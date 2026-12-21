from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import inspect

from nabz.config import API_ROOT, Settings
from nabz.database import build_engine
from nabz.main import create_app
from nabz.schemas import Healthy


@pytest.fixture
def settings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Settings:
    url = f"sqlite:///{(tmp_path / 'test.db').as_posix()}"
    monkeypatch.setenv("NABZ_DATABASE_URL", url)
    return Settings()


def test_migrations_and_healthy_response(settings: Settings) -> None:
    config = Config(str(API_ROOT / "alembic.ini"))
    command.upgrade(config, "head")
    command.upgrade(config, "head")
    with TestClient(create_app(settings)) as client:
        result = client.get("/health")
        assert result.status_code == 200
        assert result.headers["cache-control"] == "no-store"
        assert result.json() == {
            "status": "ok",
            "service": "nabz-api",
            "mode": "demo",
            "version": "0.1.0",
            "database": "ready",
        }
    engine = build_engine(settings)
    try:
        assert "app_metadata" in inspect(engine).get_table_names()
        command.downgrade(config, "base")
        assert "app_metadata" not in inspect(engine).get_table_names()
    finally:
        engine.dispose()


def test_unmigrated_database_reports_unavailable(settings: Settings) -> None:
    with TestClient(create_app(settings)) as client:
        response = client.get("/health")
        assert response.status_code == 503
        assert response.json()["status"] == "degraded"
        assert response.json()["database"] == "unavailable"


def test_health_contract_is_strict() -> None:
    with pytest.raises(ValidationError):
        Healthy.model_validate({"version": 1})
    with pytest.raises(ValidationError):
        Healthy.model_validate({"version": "0.1.0", "database": "unavailable"})
    with pytest.raises(ValidationError):
        Healthy.model_validate({"version": "0.1.0", "patient": "unexpected"})
