from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from nabz.config import API_ROOT, Settings
from nabz.database import build_engine
from nabz.main import create_app


@pytest.fixture
def api_settings(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Settings:
    monkeypatch.setenv("NABZ_DATABASE_URL", f"sqlite:///{(tmp_path / 'triage.db').as_posix()}")
    return Settings()


@pytest.fixture
def migrated_engine(api_settings: Settings) -> Iterator[Engine]:
    command.upgrade(Config(str(API_ROOT / "alembic.ini")), "head")
    engine = build_engine(api_settings)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def triage_client(api_settings: Settings, migrated_engine: Engine) -> Iterator[TestClient]:
    with TestClient(create_app(api_settings)) as client:
        yield client
