"""Create the append-only triage audit metadata table."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | Sequence[str] | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "triage_audit_events",
        sa.Column("sequence", sa.Integer(), primary_key=True, autoincrement=False),
        sa.Column("session_id", sa.String(length=36), nullable=False),
        sa.Column("event_timestamp", sa.String(length=40), nullable=False),
        sa.Column("rule_version", sa.String(length=64), nullable=False),
        sa.Column("decision_category", sa.String(length=64), nullable=False),
        sa.Column("matched_rule_ids", sa.Text(), nullable=False),
        sa.Column("previous_hash", sa.String(length=64), nullable=False, unique=True),
        sa.Column("current_hash", sa.String(length=64), nullable=False, unique=True),
    )


def downgrade() -> None:
    op.drop_table("triage_audit_events")
