from threading import Lock
from time import monotonic
from uuid import uuid4

from pydantic import ValidationError
from sqlalchemy import Engine
from sqlalchemy.exc import SQLAlchemyError

from nabz.triage.arbitration import SignalProvider
from nabz.triage.audit import AuditIntegrityError, append_event
from nabz.triage.conversation import SessionState, evaluate_turn
from nabz.triage.rules import RuleSet
from nabz.triage.schemas import SessionCreate, SessionCreated, TurnRequest, TurnResponse


class SessionNotFound(Exception):
    pass


class StaleRevision(Exception):
    pass


class SessionUnavailable(Exception):
    pass


class InvalidTurn(Exception):
    pass


class SessionService:
    """Process-local fictional sessions and transactional audit persistence."""

    def __init__(
        self,
        engine: Engine,
        rules: RuleSet,
        *,
        ml_provider: SignalProvider | None = None,
        llm_provider: SignalProvider | None = None,
        max_sessions: int = 1000,
        session_ttl_seconds: int = 3600,
    ) -> None:
        self.engine = engine
        self.rules = rules
        self.ml_provider = ml_provider
        self.llm_provider = llm_provider
        self.max_sessions = max_sessions
        self.sessions: dict[str, SessionState] = {}
        self.last_seen: dict[str, float] = {}
        self.session_ttl_seconds = session_ttl_seconds
        self.lock = Lock()

    def create(self, request: SessionCreate) -> SessionCreated:
        with self.lock:
            now = monotonic()
            for session_id, last_seen in list(self.last_seen.items()):
                if now - last_seen >= self.session_ttl_seconds:
                    del self.last_seen[session_id]
                    del self.sessions[session_id]
            if len(self.sessions) >= self.max_sessions:
                raise SessionUnavailable("Session capacity reached")
            session_id = str(uuid4())
            self.sessions[session_id] = SessionState(
                age_group=request.age_group,
                age_answered=request.age_group != "unknown",
                simulate_provider_outage=request.simulate_provider_outage,
            )
            self.last_seen[session_id] = now
            return SessionCreated(session_id=session_id, rule_engine_version=self.rules.version)

    def turn(self, request: TurnRequest) -> TurnResponse:
        with self.lock:
            previous = self.sessions.get(request.session_id)
            if previous is None:
                raise SessionNotFound
            if monotonic() - self.last_seen[request.session_id] >= self.session_ttl_seconds:
                del self.sessions[request.session_id]
                del self.last_seen[request.session_id]
                raise SessionNotFound
            if previous.revision != request.expected_revision:
                raise StaleRevision
            try:
                result = evaluate_turn(
                    previous,
                    request,
                    self.rules,
                    ml_provider=self.ml_provider,
                    llm_provider=self.llm_provider,
                )
            except ValidationError as error:
                raise InvalidTurn from error
            if len(result.session.facts) > 128:
                raise InvalidTurn
            try:
                audit_hash = append_event(self.engine, request.session_id, result.trace)
            except (AuditIntegrityError, SQLAlchemyError) as error:
                raise SessionUnavailable("Decision audit unavailable") from error
            response = TurnResponse(
                session_id=request.session_id,
                revision=result.session.revision,
                conversation_state=result.conversation_state,
                next_question=result.next_question,
                decision=result.trace,
                audit_hash=audit_hash,
            )
            self.sessions[request.session_id] = result.session
            self.last_seen[request.session_id] = monotonic()
            return response
