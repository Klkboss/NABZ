from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine, delete, inspect, select, update
from sqlalchemy.orm import Session

from nabz.database import TriageAuditEvent
from nabz.triage.audit import GENESIS_HASH, append_event, verify_audit
from nabz.triage.conversation import SessionState, evaluate_turn
from nabz.triage.ontology import SymptomUpdate
from nabz.triage.rules import load_rules
from nabz.triage.schemas import TurnRequest


def write_two_events(client: TestClient) -> tuple[str, str]:
    sid = client.post("/api/v1/sessions", json={"simulated": True}).json()["session_id"]
    first = client.post(
        "/api/v1/triage/turn",
        json={
            "session_id": sid,
            "expected_revision": 0,
            "updates": [{"symptom_id": "severe_breathing_difficulty", "answer": "yes"}],
        },
    )
    assert first.status_code == 200
    second = client.post(
        "/api/v1/triage/turn",
        json={"session_id": sid, "expected_revision": 1, "updates": []},
    )
    assert second.status_code == 200
    return str(first.json()["audit_hash"]), str(second.json()["audit_hash"])


def test_chain_metadata_and_tampering_detection(
    triage_client: TestClient, migrated_engine: Engine
) -> None:
    first_hash, second_hash = write_two_events(triage_client)
    report = verify_audit(migrated_engine, expected_head=second_hash)
    assert report.valid
    assert report.checked_events == 2
    columns = {
        column["name"] for column in inspect(migrated_engine).get_columns("triage_audit_events")
    }
    assert columns == {
        "sequence",
        "session_id",
        "event_timestamp",
        "rule_version",
        "decision_category",
        "matched_rule_ids",
        "previous_hash",
        "current_hash",
    }
    with Session(migrated_engine) as session:
        rows = session.scalars(select(TriageAuditEvent).order_by(TriageAuditEvent.sequence)).all()
        assert rows[0].previous_hash == GENESIS_HASH
        assert rows[0].current_hash == first_hash
        assert rows[1].previous_hash == first_hash
        assert rows[1].current_hash == second_hash
        assert rows[0].decision_category == "EMERGENCY+HUMAN_REVIEW"
        assert rows[0].matched_rule_ids == '["E-BREATH-001"]'
    with migrated_engine.begin() as connection:
        connection.execute(
            update(TriageAuditEvent)
            .where(TriageAuditEvent.sequence == 1)
            .values(decision_category="SELF_CARE")
        )
    verified = verify_audit(migrated_engine)
    assert not verified.valid
    assert verified.error_sequence == 1


def test_suffix_deletion_requires_external_head(
    triage_client: TestClient, migrated_engine: Engine
) -> None:
    first_hash, second_hash = write_two_events(triage_client)
    with migrated_engine.begin() as connection:
        connection.execute(delete(TriageAuditEvent).where(TriageAuditEvent.sequence == 2))
    # A consistent prefix alone cannot reveal a removed suffix.
    assert verify_audit(migrated_engine).valid
    assert verify_audit(migrated_engine).head_hash == first_hash
    anchored = verify_audit(migrated_engine, expected_head=second_hash)
    assert not anchored.valid
    assert anchored.checked_events == 1


def test_concurrent_appends_cannot_fork(migrated_engine: Engine) -> None:
    rules = load_rules()

    def append_fictional(_: int) -> str:
        sid = str(uuid4())
        trace = evaluate_turn(
            SessionState(),
            TurnRequest(
                session_id=sid,
                expected_revision=0,
                updates=[SymptomUpdate(symptom_id="stroke_signs", answer="yes")],
            ),
            rules,
        ).trace
        return append_event(migrated_engine, sid, trace)

    with ThreadPoolExecutor(max_workers=4) as executor:
        hashes = list(executor.map(append_fictional, range(4)))
    report = verify_audit(migrated_engine)
    assert report.valid
    assert report.checked_events == 4
    assert len(set(hashes)) == 4
    assert report.head_hash in hashes
