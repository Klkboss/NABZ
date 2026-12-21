from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator

from nabz.triage.arbitration import DecisionReason, ProviderSignal, ReviewReason
from nabz.triage.ontology import (
    AgeGroup,
    Question,
    StrictModel,
    SymptomFact,
    SymptomUpdate,
    Urgency,
)
from nabz.triage.rules import RuleMatch, SourceReference

SessionId = Annotated[
    str,
    Field(pattern=r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"),
]
DISCLAIMER = "Fictional research demonstration only. NABZ has no clinical validation."


class SessionCreate(StrictModel):
    simulated: Literal[True]
    age_group: AgeGroup = "unknown"
    simulate_provider_outage: bool = False

    @field_validator("simulated", mode="before")
    @classmethod
    def require_simulation(cls, value: object) -> object:
        if value is not True:
            raise ValueError("Only fictional demonstrations are supported")
        return value


class SessionCreated(StrictModel):
    session_id: SessionId
    revision: Literal[0] = 0
    simulated: Literal[True] = True
    rule_engine_version: str
    disclaimer: str = DISCLAIMER


class TurnRequest(StrictModel):
    session_id: SessionId
    expected_revision: Annotated[int, Field(ge=0, le=1_000_000)]
    age_group: AgeGroup | None = None
    correct_age_group: bool = False
    updates: list[SymptomUpdate] = Field(default_factory=list, max_length=32)

    @model_validator(mode="after")
    def check_age_correction(self) -> "TurnRequest":
        if self.correct_age_group and self.age_group is None:
            raise ValueError("An age correction requires an age group")
        return self


class DecisionTrace(StrictModel):
    rule_engine_version: str
    age_group: AgeGroup
    confirmed_facts: list[SymptomFact]
    uncertain_facts: list[SymptomFact]
    conflicting_facts: list[SymptomFact]
    conflicting_age_group: bool
    unanswered_questions: list[Question]
    unsupported_symptom_ids: list[str]
    applicable_rule_ids: list[str]
    matched_rules: list[RuleMatch]
    retained_rule_matches: list[RuleMatch]
    source_references: list[SourceReference]
    ml_signal: ProviderSignal
    llm_signal: ProviderSignal
    deterministic_urgency: Urgency | None
    retained_safety_urgency: Urgency | None
    final_urgency: Urgency | None
    human_review_required: bool
    review_reasons: list[ReviewReason]
    decision_reasons: list[DecisionReason]
    clinical_validation: Literal[False] = False


class TurnResponse(StrictModel):
    session_id: SessionId
    revision: int
    simulated: Literal[True] = True
    conversation_state: Literal["AWAITING_ANSWER", "HUMAN_REVIEW", "ESCALATED", "COMPLETE"]
    next_question: Question | None
    decision: DecisionTrace
    audit_hash: Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]
    disclaimer: str = DISCLAIMER


class VersionedHealth(StrictModel):
    service: Literal["nabz-api"] = "nabz-api"
    mode: Literal["demo"] = "demo"
    status: Literal["ok", "degraded"]
    database: Literal["ready", "unavailable"]
    version: str
    rule_engine_version: str
    clinical_validation: Literal[False] = False

    @model_validator(mode="after")
    def check_status(self) -> "VersionedHealth":
        if (self.status == "ok") != (self.database == "ready"):
            raise ValueError("Inconsistent health status")
        return self


class ErrorResponse(StrictModel):
    detail: str
