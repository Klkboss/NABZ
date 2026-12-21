from collections.abc import Callable, Mapping
from types import MappingProxyType
from typing import Literal

from pydantic import model_validator

from nabz.triage.ontology import (
    URGENCY_PRIORITY,
    AgeGroup,
    StrictModel,
    SymptomFact,
    Urgency,
)
from nabz.triage.rules import RuleMatch

ReviewReason = Literal[
    "MISSING_INFORMATION",
    "UNCERTAIN_INFORMATION",
    "CONFLICTING_INFORMATION",
    "UNSUPPORTED_SYMPTOM",
    "UNSUPPORTED_POPULATION",
    "OUTSIDE_SUPPORTED_PATTERN",
    "HIGHER_RISK_CONTEXT",
    "OTHER_CONCERNS",
    "PROVIDER_UNAVAILABLE",
    "SAFETY_CORRECTION",
    "RETAINED_ESCALATION",
]
DecisionReason = Literal[
    "DETERMINISTIC_RULE_MATCH",
    "ELIGIBLE_PROVIDER_ESCALATION",
    "RETAINED_SAFETY_ESCALATION",
    "SELF_CARE_WITHHELD",
    "NO_ELIGIBLE_URGENCY",
    "HUMAN_REVIEW_REQUIRED",
]


class ProviderSignal(StrictModel):
    availability: Literal["not_configured", "available", "unavailable"]
    proposed_urgency: Urgency | None = None
    eligible: bool = False

    @model_validator(mode="after")
    def check_availability(self) -> "ProviderSignal":
        if self.availability != "available" and (self.proposed_urgency or self.eligible):
            raise ValueError("Unavailable providers cannot supply urgency signals")
        if self.eligible and self.proposed_urgency is None:
            raise ValueError("An eligible signal requires an urgency")
        return self


# Future trusted server-side adapters receive structured facts, never raw text.
SignalProvider = Callable[[AgeGroup, Mapping[str, SymptomFact]], ProviderSignal]


def read_provider(
    provider: SignalProvider | None,
    age_group: AgeGroup,
    facts: Mapping[str, SymptomFact],
) -> ProviderSignal:
    if provider is None:
        return ProviderSignal(availability="not_configured")
    try:
        # Revalidate provider output even if an adapter bypassed normal model construction.
        isolated_facts = MappingProxyType(
            {key: fact.model_copy(deep=True) for key, fact in facts.items()}
        )
        result = provider(age_group, isolated_facts)
        return ProviderSignal.model_validate(result.model_dump())
    except Exception:
        return ProviderSignal(availability="unavailable")


class Arbitration(StrictModel):
    deterministic_urgency: Urgency | None
    final_urgency: Urgency | None
    human_review_required: bool
    review_reasons: list[ReviewReason]
    decision_reasons: list[DecisionReason]


def strongest(urgencies: list[Urgency]) -> Urgency | None:
    if not urgencies:
        return None
    winner: Urgency = max(urgencies, key=URGENCY_PRIORITY.__getitem__)
    return winner


def arbitrate(
    matches: list[RuleMatch],
    review_reasons: list[ReviewReason],
    ml: ProviderSignal,
    llm: ProviderSignal,
    retained_urgency: Urgency | None = None,
) -> Arbitration:
    reasons = list(dict.fromkeys(review_reasons))
    decision_reasons: list[DecisionReason] = []
    deterministic = strongest([match.urgency for match in matches])
    if matches:
        decision_reasons.append("DETERMINISTIC_RULE_MATCH")
    if any(signal.availability == "unavailable" for signal in (ml, llm)):
        reasons.append("PROVIDER_UNAVAILABLE")

    # Providers may only add eligible escalation. Neither can authorize SELF_CARE.
    provider_urgencies = [
        signal.proposed_urgency
        for signal in (ml, llm)
        if signal.availability == "available"
        and signal.eligible
        and signal.proposed_urgency is not None
        and signal.proposed_urgency != "SELF_CARE"
    ]
    candidates: list[Urgency] = list(provider_urgencies)
    if deterministic is not None:
        candidates.append(deterministic)
    current = strongest(candidates)
    if provider_urgencies and (
        deterministic is None
        or max(URGENCY_PRIORITY[urgency] for urgency in provider_urgencies)
        > URGENCY_PRIORITY[deterministic]
    ):
        decision_reasons.append("ELIGIBLE_PROVIDER_ESCALATION")

    if retained_urgency in ("EMERGENCY", "URGENT") and (
        current is None or URGENCY_PRIORITY[retained_urgency] > URGENCY_PRIORITY[current]
    ):
        current = retained_urgency
        reasons.append("RETAINED_ESCALATION")
        decision_reasons.append("RETAINED_SAFETY_ESCALATION")

    # Review is independent of urgency. Only a fully supported deterministic match may
    # produce SELF_CARE, and every uncertainty/review reason inhibits that category.
    if current == "SELF_CARE" and reasons:
        current = None
        decision_reasons.append("SELF_CARE_WITHHELD")
    if current is None:
        if not reasons:
            reasons.append("OUTSIDE_SUPPORTED_PATTERN")
        decision_reasons.append("NO_ELIGIBLE_URGENCY")
    if reasons:
        decision_reasons.append("HUMAN_REVIEW_REQUIRED")

    return Arbitration(
        deterministic_urgency=deterministic,
        final_urgency=current,
        human_review_required=bool(reasons),
        review_reasons=list(dict.fromkeys(reasons)),
        decision_reasons=decision_reasons,
    )
