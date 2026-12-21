import json
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine, select

from nabz.asha import catalog
from nabz.config import Settings
from nabz.database import AshaEncounter
from nabz.triage.rules import load_rules
from nabz.triage.scenarios import load_scenarios

AUTH = {"Authorization": "Bearer " + "a" * 64}
OTHER = {"Authorization": "Bearer " + "b" * 64}


def operation() -> dict[str, object]:
    return {
        "encounter_id": str(uuid4()),
        "operation_id": str(uuid4()),
        "revision": 1,
        "simulated": True,
        "created_at": "2026-12-21T12:00:00.000Z",
        "catalog_version": "asha-1",
        "rule_version": "1.0.0-experimental",
        "scenario_id": "emergency-breathing",
        "referral": "pending",
    }


def test_catalog_matches_actual_backend() -> None:
    path = Path(__file__).resolve().parents[2] / "web/src/lib/asha/catalog.json"
    actual = catalog(load_rules(), load_scenarios()).model_dump(mode="json")
    assert json.loads(path.read_text(encoding="utf-8-sig")) == actual
    assert {s["decision"]["final_urgency"] for s in actual["scenarios"]} == {
        "EMERGENCY",
        "URGENT",
        "SOON",
        None,
    }


def test_batch_idempotency_conflicts_access_and_deletion(
    triage_client: TestClient, migrated_engine: Engine
) -> None:
    endpoint = "/api/v1/asha/sync"
    item = operation()
    assert triage_client.post(endpoint, json={"encounters": [item]}).status_code == 401

    def sync(value: dict[str, object], auth: dict[str, str] = AUTH) -> str:
        response = triage_client.post(endpoint, headers=auth, json={"encounters": [value]})
        assert response.status_code == 200
        return str(response.json()["results"][0]["status"])

    assert sync(item) == sync(item) == "synced"
    assert sync(item, OTHER) == "conflict"
    assert sync({**item, "referral": "completed"}) == "conflict"
    assert sync({**operation(), "rule_version": "old"}) == "unsupported"
    completed = {**item, "revision": 2, "operation_id": str(uuid4()), "referral": "completed"}
    assert sync(completed, OTHER) == "conflict"
    assert sync(completed) == sync(completed) == "synced"
    assert sync(item) == "conflict"
    deleted = {**completed, "revision": 3, "operation_id": str(uuid4()), "referral": "deleted"}
    assert sync(deleted) == sync(deleted) == "synced"
    assert sync({**completed, "revision": 4, "operation_id": str(uuid4())}) == "conflict"
    with migrated_engine.connect() as connection:
        rows = connection.execute(select(AshaEncounter.__table__)).mappings().all()
    assert len(rows) == 1
    assert rows[0]["payload"] == ""
    assert rows[0]["revision"] == 3
    assert rows[0]["owner_hash"] != AUTH["Authorization"]


def test_unavailable_sync_database_and_invalid_payload(api_settings: Settings) -> None:
    from nabz.main import create_app

    item = operation()
    with TestClient(create_app(api_settings)) as client:
        assert (
            client.post("/api/v1/asha/sync", headers=AUTH, json={"encounters": [item]}).status_code
            == 503
        )
        assert (
            client.post(
                "/api/v1/asha/sync",
                headers=AUTH,
                json={"encounters": [{**item, "simulated": False}]},
            ).status_code
            == 422
        )
