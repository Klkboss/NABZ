"""Restricted fictional offline catalog and capability-scoped batch sync."""

from datetime import datetime
from hashlib import sha256
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Header, HTTPException, Response
from pydantic import Field, field_validator, model_validator
from sqlalchemy import Engine, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from nabz.database import AshaEncounter
from nabz.triage.conversation import SessionState, evaluate_turn
from nabz.triage.ontology import StrictModel
from nabz.triage.rules import RuleSet, load_rules
from nabz.triage.scenarios import DemoDataset, load_scenarios
from nabz.triage.schemas import DecisionTrace, SessionId, TurnRequest

CATALOG_VERSION = "asha-1"
SUPPORTED = (
    "emergency-breathing",
    "urgent-breathlessness",
    "soon-worsening",
    "incomplete-information",
)


class Scenario(StrictModel):
    scenario_id: str
    description: str
    decision: DecisionTrace


class Catalog(StrictModel):
    version: str
    rule_version: str
    scenarios: list[Scenario]


def catalog(rules: RuleSet, dataset: DemoDataset) -> Catalog:
    results = []
    for case in dataset.scenarios:
        if case.scenario_id not in SUPPORTED:
            continue
        state = SessionState(
            age_group=case.session.age_group, age_answered=case.session.age_group != "unknown"
        )
        for turn in case.turns:
            request = TurnRequest.model_validate(
                {**turn.request, "session_id": str(uuid4()), "expected_revision": state.revision}
            )
            result = evaluate_turn(state, request, rules)
            state = result.session
        results.append(
            Scenario(
                scenario_id=case.scenario_id, description=case.description, decision=result.trace
            )
        )
    return Catalog(version=CATALOG_VERSION, rule_version=rules.version, scenarios=results)


class Encounter(StrictModel):
    encounter_id: SessionId
    operation_id: SessionId
    revision: Annotated[int, Field(ge=1, le=10000)]
    simulated: Literal[True]
    created_at: Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$")]
    catalog_version: str = Field(pattern=r"^[a-z0-9-]{1,32}$")
    rule_version: str = Field(pattern=r"^[a-z0-9.-]{1,64}$")
    scenario_id: str = Field(pattern=r"^[a-z0-9-]{1,64}$")
    referral: Literal["pending", "completed", "deleted"]

    @field_validator("simulated", mode="before")
    @classmethod
    def require_fictional(cls, value: object) -> object:
        if value is not True:
            raise ValueError("Only fictional encounters are supported")
        return value

    @model_validator(mode="after")
    def valid_date(self) -> "Encounter":
        datetime.fromisoformat(self.created_at)
        return self


class Batch(StrictModel):
    encounters: list[Encounter] = Field(min_length=1, max_length=25)


class SyncResult(StrictModel):
    encounter_id: SessionId
    operation_id: SessionId
    status: Literal["synced", "conflict", "unsupported"]


class BatchResult(StrictModel):
    results: list[SyncResult]


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def persist(engine: Engine, owner: str, encounter: Encounter, current: Catalog) -> str:
    payload = encounter.model_dump_json()
    fingerprint = digest(payload)
    with Session(engine) as session, session.begin():
        existing = session.get(AshaEncounter, encounter.encounter_id)
        if existing is not None:
            if existing.owner_hash != owner:
                return "conflict"
            if (
                existing.payload_hash == fingerprint
                and existing.operation_id == encounter.operation_id
            ):
                return "synced"
            if (
                existing.revision + 1 != encounter.revision
                or existing.operation_id == encounter.operation_id
            ):
                return "conflict"
            if existing.payload == "":
                return "conflict"
            previous = Encounter.model_validate_json(existing.payload)
            if (
                previous.scenario_id,
                previous.created_at,
                previous.rule_version,
                previous.catalog_version,
            ) != (
                encounter.scenario_id,
                encounter.created_at,
                encounter.rule_version,
                encounter.catalog_version,
            ):
                return "conflict"
        elif encounter.revision != 1:
            return "conflict"
        if encounter.referral != "deleted" and (
            encounter.rule_version != current.rule_version
            or encounter.catalog_version != current.version
            or encounter.scenario_id not in SUPPORTED
        ):
            return "unsupported"
        values = dict(
            owner_hash=owner,
            revision=encounter.revision,
            operation_id=encounter.operation_id,
            payload_hash=fingerprint,
            payload="" if encounter.referral == "deleted" else payload,
        )
        if existing is None:
            session.add(AshaEncounter(encounter_id=encounter.encounter_id, **values))
        else:
            changed = session.connection().execute(
                update(AshaEncounter)
                .where(
                    AshaEncounter.encounter_id == encounter.encounter_id,
                    AshaEncounter.revision == encounter.revision - 1,
                )
                .values(**values)
            )
            if changed.rowcount != 1:
                return "conflict"
    return "synced"


def create_asha_router(engine: Engine, rules: RuleSet, dataset: DemoDataset) -> APIRouter:
    router = APIRouter(prefix="/api/v1/asha", tags=["fictional-asha"])
    current = catalog(rules, dataset)

    @router.post("/sync", response_model=BatchResult)
    def sync(
        batch: Batch, response: Response, authorization: Annotated[str | None, Header()] = None
    ) -> BatchResult:
        import re

        response.headers["Cache-Control"] = "no-store"
        if authorization is None or re.fullmatch(r"Bearer [0-9a-f]{64}", authorization) is None:
            raise HTTPException(401, "Workspace capability required")
        owner = digest(authorization[7:])
        results = []
        for encounter in batch.encounters:
            try:
                status = persist(engine, owner, encounter, current)
            except IntegrityError:
                try:
                    status = persist(engine, owner, encounter, current)
                except SQLAlchemyError as error:
                    raise HTTPException(503, "Synchronization unavailable") from error
            except SQLAlchemyError as error:
                raise HTTPException(
                    503, "Synchronization unavailable; retry exact operation"
                ) from error
            results.append(
                SyncResult.model_validate(
                    {
                        "encounter_id": encounter.encounter_id,
                        "operation_id": encounter.operation_id,
                        "status": status,
                    }
                )
            )
        return BatchResult(results=results)

    return router


if __name__ == "__main__":
    print(catalog(load_rules(), load_scenarios()).model_dump_json(indent=2))
