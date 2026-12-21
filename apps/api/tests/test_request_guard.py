import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from nabz.config import Settings
from nabz.database import AshaEncounter
from nabz.main import create_app
from nabz.request_guard import LIMITS


def test_cross_origin_host_and_bounded_body(triage_client: TestClient) -> None:
    endpoint = "/api/v1/sessions"
    assert (
        triage_client.post(
            endpoint, headers={"origin": "https://other.example"}, json={"simulated": True}
        ).status_code
        == 403
    )
    assert (
        triage_client.post(
            endpoint, headers={"sec-fetch-site": "cross-site"}, json={"simulated": True}
        ).status_code
        == 403
    )
    assert (
        triage_client.post(
            endpoint, headers={"host": "other.example"}, json={"simulated": True}
        ).status_code
        == 400
    )
    oversized = triage_client.post(
        endpoint, headers={"content-type": "application/json"}, content=b" " * 40000
    )
    assert oversized.status_code == 413
    assert oversized.headers["cache-control"] == "no-store"
    assert (
        triage_client.post(
            endpoint, headers={"origin": "http://testserver"}, json={"simulated": True}
        ).status_code
        == 201
    )
    preflight = triage_client.options(
        endpoint,
        headers={"origin": "https://other.example", "access-control-request-method": "POST"},
    )
    assert "access-control-allow-origin" not in preflight.headers


def test_rate_limit_recovery(
    api_settings: Settings, migrated_engine: Engine, monkeypatch: pytest.MonkeyPatch
) -> None:
    now = [100.0]
    monkeypatch.setattr("nabz.request_guard.monotonic", lambda: now[0])
    monkeypatch.setitem(LIMITS, "/api/v1/sessions", 2)
    with TestClient(create_app(api_settings)) as client:
        for _ in range(2):
            assert client.post("/api/v1/sessions", json={"simulated": True}).status_code == 201
        denied = client.post("/api/v1/sessions", json={"simulated": True})
        assert denied.status_code == 429
        assert denied.headers["retry-after"] == "60"
        now[0] += 61
        assert client.post("/api/v1/sessions", json={"simulated": True}).status_code == 201


def test_expired_session_requires_new_assessment(
    triage_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    now = [100.0]
    monkeypatch.setattr("nabz.triage.session_service.monotonic", lambda: now[0])
    created = triage_client.post("/api/v1/sessions", json={"simulated": True}).json()
    turn: dict[str, object] = {
        "session_id": created["session_id"],
        "expected_revision": 0,
        "updates": [{"symptom_id": "severe_breathing_difficulty", "answer": "yes"}],
    }
    result = triage_client.post("/api/v1/triage/turn", json=turn)
    assert result.json()["decision"]["final_urgency"] == "EMERGENCY"
    now[0] += 3601
    turn["expected_revision"] = 1
    expired = triage_client.post("/api/v1/triage/turn", json=turn)
    assert expired.status_code == 404
    assert "decision" not in expired.json()


def test_health_requires_asha_migration(triage_client: TestClient, migrated_engine: Engine) -> None:
    from typing import cast

    from sqlalchemy import Table

    cast(Table, AshaEncounter.__table__).drop(migrated_engine)
    assert triage_client.get("/health").status_code == 200  # phase-zero compatibility
    assert triage_client.get("/api/v1/health").status_code == 503


def test_research_requires_explicit_boolean_fictional_consent(triage_client: TestClient) -> None:
    response = triage_client.post(
        "/api/v1/research/sample", json={"simulated": 1, "sample_id": "held-out"}
    )
    assert response.status_code == 422
