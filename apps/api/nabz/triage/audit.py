"""Canonical hash-chained decision metadata and an offline verification CLI."""

import argparse
import hashlib
import json
import re
from datetime import UTC, datetime
from time import sleep
from typing import Annotated

from pydantic import Field, model_validator
from sqlalchemy import Engine, select
from sqlalchemy.exc import IntegrityError, OperationalError, SQLAlchemyError
from sqlalchemy.orm import Session

from nabz.config import Settings
from nabz.database import TriageAuditEvent, build_engine
from nabz.triage.ontology import URGENCY_PRIORITY, StrictModel
from nabz.triage.schemas import DecisionTrace, SessionId

GENESIS_HASH = "0" * 64
Hash = Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]
RULE_ID_PATTERN = re.compile(r"^[A-Z][A-Z0-9-]{2,39}$")
DECISION_CATEGORIES = {
    *URGENCY_PRIORITY,
    "HUMAN_REVIEW",
    *(f"{urgency}+HUMAN_REVIEW" for urgency in URGENCY_PRIORITY),
}


class AuditIntegrityError(Exception):
    """A chain head cannot be trusted or an append could not be committed."""


class AuditPayload(StrictModel):
    sequence: Annotated[int, Field(ge=1)]
    session_id: SessionId
    event_timestamp: str
    rule_version: Annotated[str, Field(pattern=r"^\d+\.\d+\.\d+-experimental$")]
    decision_category: str
    matched_rule_ids: list[str]
    previous_hash: Hash

    @model_validator(mode="after")
    def validate_metadata(self) -> "AuditPayload":
        timestamp = datetime.fromisoformat(self.event_timestamp)
        if timestamp.utcoffset() != UTC.utcoffset(timestamp):
            raise ValueError("Audit timestamps must be UTC")
        if self.decision_category not in DECISION_CATEGORIES:
            raise ValueError("Invalid audit decision category")
        if self.matched_rule_ids != sorted(set(self.matched_rule_ids)) or any(
            not RULE_ID_PATTERN.fullmatch(rule_id) for rule_id in self.matched_rule_ids
        ):
            raise ValueError("Audit rule IDs must be unique, sorted catalog identifiers")
        return self


class AuditVerification(StrictModel):
    valid: bool
    checked_events: int
    head_hash: Hash
    error_sequence: int | None = None
    error: str | None = None


def calculate_hash(payload: AuditPayload) -> str:
    canonical = json.dumps(
        payload.model_dump(), sort_keys=True, separators=(",", ":"), ensure_ascii=True
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def payload_from_row(row: TriageAuditEvent) -> AuditPayload:
    return AuditPayload(
        sequence=row.sequence,
        session_id=row.session_id,
        event_timestamp=row.event_timestamp,
        rule_version=row.rule_version,
        decision_category=row.decision_category,
        matched_rule_ids=json.loads(row.matched_rule_ids),
        previous_hash=row.previous_hash,
    )


def decision_category(trace: DecisionTrace) -> str:
    if trace.final_urgency is None:
        return "HUMAN_REVIEW"
    if trace.human_review_required:
        return f"{trace.final_urgency}+HUMAN_REVIEW"
    return trace.final_urgency


def append_event(engine: Engine, session_id: str, trace: DecisionTrace) -> str:
    rule_ids = sorted(
        {rule.rule_id for rule in [*trace.matched_rules, *trace.retained_rule_matches]}
    )
    # A unique sequence and previous hash prevent forks. Retry contending transactions.
    for attempt in range(3):
        try:
            with Session(engine) as session, session.begin():
                tail = session.scalar(
                    select(TriageAuditEvent).order_by(TriageAuditEvent.sequence.desc()).limit(1)
                )
                if tail is not None:
                    try:
                        valid_tail = calculate_hash(payload_from_row(tail)) == tail.current_hash
                    except (ValueError, TypeError):
                        valid_tail = False
                    if not valid_tail:
                        raise AuditIntegrityError("Audit chain head failed integrity verification")
                payload = AuditPayload(
                    sequence=tail.sequence + 1 if tail else 1,
                    session_id=session_id,
                    event_timestamp=datetime.now(UTC).isoformat(timespec="microseconds"),
                    rule_version=trace.rule_engine_version,
                    decision_category=decision_category(trace),
                    matched_rule_ids=rule_ids,
                    previous_hash=tail.current_hash if tail else GENESIS_HASH,
                )
                event_hash = calculate_hash(payload)
                session.add(
                    TriageAuditEvent(
                        sequence=payload.sequence,
                        session_id=payload.session_id,
                        event_timestamp=payload.event_timestamp,
                        rule_version=payload.rule_version,
                        decision_category=payload.decision_category,
                        matched_rule_ids=json.dumps(rule_ids, separators=(",", ":")),
                        previous_hash=payload.previous_hash,
                        current_hash=event_hash,
                    )
                )
            return event_hash
        except (IntegrityError, OperationalError) as error:
            if attempt == 2:
                raise AuditIntegrityError("Audit append could not be committed") from error
            sleep(0.025 * (attempt + 1))
    raise AuditIntegrityError("Audit append failed")


def verify_audit(engine: Engine, expected_head: str | None = None) -> AuditVerification:
    previous_hash = GENESIS_HASH
    checked = 0
    with Session(engine) as session:
        rows = session.scalars(
            select(TriageAuditEvent)
            .order_by(TriageAuditEvent.sequence)
            .execution_options(yield_per=256)
        )
        for row in rows:
            try:
                payload = payload_from_row(row)
                valid = (
                    payload.sequence == checked + 1
                    and payload.previous_hash == previous_hash
                    and calculate_hash(payload) == row.current_hash
                )
            except (ValueError, TypeError):
                valid = False
            if not valid:
                return AuditVerification(
                    valid=False,
                    checked_events=checked,
                    head_hash=previous_hash,
                    error_sequence=row.sequence,
                    error="Event metadata or chain link failed verification",
                )
            previous_hash = row.current_hash
            checked += 1
    if expected_head is not None and previous_hash != expected_head:
        return AuditVerification(
            valid=False,
            checked_events=checked,
            head_hash=previous_hash,
            error="Chain head differs from the independently retained expected hash",
        )
    return AuditVerification(valid=True, checked_events=checked, head_hash=previous_hash)


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify the local fictional NABZ audit trail")
    parser.add_argument("--expected-head", help="Independently retained latest event hash")
    args = parser.parse_args()
    if args.expected_head is not None and not re.fullmatch(r"[a-f0-9]{64}", args.expected_head):
        parser.error("--expected-head must be a lowercase SHA-256 hexadecimal hash")
    engine = build_engine(Settings())
    try:
        result = verify_audit(engine, args.expected_head)
        print(result.model_dump_json(indent=2))
        return 0 if result.valid else 1
    except SQLAlchemyError:
        print(json.dumps({"valid": False, "error": "Audit database unavailable; run migrations"}))
        return 1
    finally:
        engine.dispose()


if __name__ == "__main__":
    raise SystemExit(main())
