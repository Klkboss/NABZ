from pathlib import Path

from sqlalchemy import Engine, String, Text, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from nabz.config import Settings


class Base(DeclarativeBase):
    pass


class AppMetadata(Base):
    """Non-patient application metadata available after migration."""

    __tablename__ = "app_metadata"

    key: Mapped[str] = mapped_column(String(255), primary_key=True)
    value: Mapped[str] = mapped_column(String(255))


class TriageAuditEvent(Base):
    """Append-only application audit metadata; no symptom or conversation payloads."""

    __tablename__ = "triage_audit_events"

    sequence: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    session_id: Mapped[str] = mapped_column(String(36))
    event_timestamp: Mapped[str] = mapped_column(String(40))
    rule_version: Mapped[str] = mapped_column(String(64))
    decision_category: Mapped[str] = mapped_column(String(64))
    matched_rule_ids: Mapped[str] = mapped_column(Text)
    previous_hash: Mapped[str] = mapped_column(String(64), unique=True)
    current_hash: Mapped[str] = mapped_column(String(64), unique=True)


class AshaEncounter(Base):
    __tablename__ = "asha_encounters"
    encounter_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    owner_hash: Mapped[str] = mapped_column(String(64))
    revision: Mapped[int]
    operation_id: Mapped[str] = mapped_column(String(36))
    payload_hash: Mapped[str] = mapped_column(String(64))
    payload: Mapped[str] = mapped_column(Text)


def build_engine(settings: Settings, *, initialize: bool = False) -> Engine:
    url = settings.resolved_database_url()
    if initialize and url.get_backend_name() == "sqlite":
        if url.database and url.database != ":memory:":
            Path(url.database).parent.mkdir(parents=True, exist_ok=True)
    return create_engine(url, pool_pre_ping=True)
