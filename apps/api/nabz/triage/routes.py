from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import Engine, select
from sqlalchemy.exc import SQLAlchemyError

from nabz import __version__
from nabz.database import AppMetadata, AshaEncounter, TriageAuditEvent
from nabz.triage.arbitration import SignalProvider
from nabz.triage.rules import RuleSet
from nabz.triage.scenarios import DemoDataset
from nabz.triage.schemas import (
    ErrorResponse,
    SessionCreate,
    SessionCreated,
    TurnRequest,
    TurnResponse,
    VersionedHealth,
)
from nabz.triage.session_service import (
    InvalidTurn,
    SessionNotFound,
    SessionService,
    SessionUnavailable,
    StaleRevision,
)


def create_triage_router(
    engine: Engine,
    rules: RuleSet,
    scenarios: DemoDataset,
    *,
    ml_provider: SignalProvider | None = None,
    llm_provider: SignalProvider | None = None,
) -> APIRouter:
    router = APIRouter(prefix="/api/v1", tags=["fictional-triage"])
    service = SessionService(engine, rules, ml_provider=ml_provider, llm_provider=llm_provider)

    @router.post(
        "/sessions",
        response_model=SessionCreated,
        status_code=status.HTTP_201_CREATED,
        responses={422: {"model": ErrorResponse}, 503: {"model": ErrorResponse}},
        summary="Start a fictional demonstration session",
    )
    def create_session(request: SessionCreate, response: Response) -> SessionCreated:
        response.headers["Cache-Control"] = "no-store"
        try:
            return service.create(request)
        except SessionUnavailable as error:
            raise HTTPException(503, "Fictional session service unavailable") from error

    @router.post(
        "/triage/turn",
        response_model=TurnResponse,
        responses={
            404: {"model": ErrorResponse},
            409: {"model": ErrorResponse},
            422: {"model": ErrorResponse},
            503: {"model": ErrorResponse},
        },
        summary="Apply structured fictional facts and return an auditable decision",
    )
    def triage_turn(request: TurnRequest, response: Response) -> TurnResponse:
        response.headers["Cache-Control"] = "no-store"
        try:
            return service.turn(request)
        except SessionNotFound as error:
            raise HTTPException(404, "Fictional session unavailable") from error
        except StaleRevision as error:
            raise HTTPException(409, "Session revision is stale") from error
        except InvalidTurn as error:
            raise HTTPException(422, "Invalid structured update or session fact limit") from error
        except SessionUnavailable as error:
            raise HTTPException(503, "Decision unavailable; human review required") from error

    @router.get(
        "/health",
        response_model=VersionedHealth,
        responses={503: {"model": VersionedHealth}},
        tags=["system"],
    )
    def versioned_health(response: Response) -> VersionedHealth:
        response.headers["Cache-Control"] = "no-store"
        try:
            with engine.connect() as connection:
                connection.execute(select(AppMetadata.key).limit(1))
                connection.execute(select(TriageAuditEvent.sequence).limit(1))
                connection.execute(select(AshaEncounter.encounter_id).limit(1))
        except SQLAlchemyError:
            response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
            return VersionedHealth(
                status="degraded",
                database="unavailable",
                version=__version__,
                rule_engine_version=rules.version,
            )
        return VersionedHealth(
            status="ok", database="ready", version=__version__, rule_engine_version=rules.version
        )

    @router.get("/demo/scenarios", response_model=DemoDataset)
    def demo_scenarios(response: Response) -> DemoDataset:
        response.headers["Cache-Control"] = "no-store"
        return scenarios

    return router
