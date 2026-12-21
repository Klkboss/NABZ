from datetime import date
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import Field, model_validator

from nabz.triage.ontology import (
    QUESTIONS,
    SELF_CARE_DENIALS,
    AgeGroup,
    Severity,
    StrictModel,
    SymptomFact,
    SymptomId,
    Urgency,
)

DATA_DIR = Path(__file__).resolve().parent / "data"
RULES_PATH = DATA_DIR / "rules.v1.json"


class SourceReference(StrictModel):
    title: Annotated[str, Field(min_length=1, max_length=200)]
    source_url: Annotated[str, Field(min_length=1, max_length=500)]
    source_version: Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}$")]
    accessed_on: Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}$")]
    intended_context: Annotated[str, Field(min_length=1, max_length=500)]

    @model_validator(mode="after")
    def validate_reference(self) -> "SourceReference":
        parts = urlsplit(self.source_url)
        if (
            parts.scheme != "https"
            or parts.hostname not in {"www.nhs.uk", "nhs.uk"}
            or parts.username
            or parts.password
            or parts.port is not None
            or not parts.path.strip("/")
            or parts.query
            or parts.fragment
        ):
            raise ValueError("Experimental catalog requires a canonical HTTPS NHS source URL")
        if date.fromisoformat(self.source_version) > date.fromisoformat(self.accessed_on):
            raise ValueError("Source version is later than access date")
        return self


class StateCondition(StrictModel):
    kind: Literal["state"]
    symptom_id: SymptomId
    equals: Literal["present", "absent"]


class SeverityCondition(StrictModel):
    kind: Literal["severity"]
    symptom_id: SymptomId
    equals: Severity


class DurationCondition(StrictModel):
    kind: Literal["duration_hours"]
    symptom_id: SymptomId
    operator: Literal["gte", "lte"]
    hours: Annotated[int, Field(ge=0, le=87600)]


Condition = Annotated[
    StateCondition | SeverityCondition | DurationCondition, Field(discriminator="kind")
]
Population = Literal["any_fictional_age", "adult_18_64", "child"]


class Rule(StrictModel):
    rule_id: Annotated[str, Field(pattern=r"^[A-Z][A-Z0-9-]{2,39}$")]
    description: Annotated[str, Field(min_length=1, max_length=500)]
    applicable_population: Population
    # Every listed condition must match. Separate rules represent alternatives.
    all_conditions: Annotated[list[Condition], Field(min_length=1, max_length=40)]
    urgency: Urgency
    source: SourceReference
    review_status: Literal["experimental_unreviewed"]
    known_limitations: Annotated[str, Field(min_length=1, max_length=1000)]

    @model_validator(mode="after")
    def validate_conditions(self) -> "Rule":
        if any(condition.symptom_id not in QUESTIONS for condition in self.all_conditions):
            raise ValueError("Rule references an unsupported symptom")
        states = [
            condition.symptom_id
            for condition in self.all_conditions
            if isinstance(condition, StateCondition)
        ]
        if len(states) != len(set(states)):
            raise ValueError("Repeated or contradictory symptom state condition")
        if self.urgency == "SELF_CARE":
            denials = {
                condition.symptom_id
                for condition in self.all_conditions
                if isinstance(condition, StateCondition) and condition.equals == "absent"
            }
            affirmed = {
                condition.symptom_id
                for condition in self.all_conditions
                if isinstance(condition, StateCondition) and condition.equals == "present"
            }
            mild_nasal_symptom = any(
                isinstance(condition, SeverityCondition)
                and condition.symptom_id == "runny_nose"
                and condition.equals == "mild"
                for condition in self.all_conditions
            )
            short_nasal_duration = any(
                isinstance(condition, DurationCondition)
                and condition.symptom_id == "runny_nose"
                and condition.operator == "lte"
                and condition.hours <= 168
                for condition in self.all_conditions
            )
            if (
                self.applicable_population != "adult_18_64"
                or not set(SELF_CARE_DENIALS).issubset(denials)
                or not {"runny_nose", "gradual_onset"}.issubset(affirmed)
                or not mild_nasal_symptom
                or not short_nasal_duration
            ):
                raise ValueError(
                    "Self-care rule lacks the narrow Phase 1 pattern and safety screen"
                )
        return self


class RuleSet(StrictModel):
    version: Annotated[str, Field(pattern=r"^\d+\.\d+\.\d+-experimental$")]
    fictional_only: Literal[True]
    rules: Annotated[list[Rule], Field(min_length=1, max_length=100)]

    @model_validator(mode="after")
    def validate_ids(self) -> "RuleSet":
        if len({rule.rule_id for rule in self.rules}) != len(self.rules):
            raise ValueError("Duplicate rule ID")
        return self


class RuleMatch(StrictModel):
    rule_id: str
    description: str
    urgency: Urgency
    applicable_population: Population
    matched_conditions: list[Condition]
    source: SourceReference
    review_status: Literal["experimental_unreviewed"]
    known_limitations: str


class RuleEvaluation(StrictModel):
    applicable_rule_ids: list[str]
    matches: list[RuleMatch]


def load_rules(path: Path = RULES_PATH) -> RuleSet:
    return RuleSet.model_validate_json(path.read_text(encoding="utf-8"))


def condition_matches(condition: Condition, facts: dict[str, SymptomFact]) -> bool:
    fact = facts.get(condition.symptom_id)
    if fact is None or fact.state == "uncertain":
        return False
    if isinstance(condition, StateCondition):
        return fact.state == condition.equals
    if fact.state != "present":
        return False
    if isinstance(condition, SeverityCondition):
        return fact.severity == condition.equals
    if not isinstance(fact.duration_hours, int):
        return False
    return (
        fact.duration_hours >= condition.hours
        if condition.operator == "gte"
        else fact.duration_hours <= condition.hours
    )


def evaluate_rules(
    rules: RuleSet, age_group: AgeGroup, facts: dict[str, SymptomFact]
) -> RuleEvaluation:
    applicable = [
        rule
        for rule in rules.rules
        if rule.applicable_population == "any_fictional_age"
        or rule.applicable_population == age_group
    ]
    matches = [
        RuleMatch(
            rule_id=rule.rule_id,
            description=rule.description,
            urgency=rule.urgency,
            applicable_population=rule.applicable_population,
            matched_conditions=rule.all_conditions,
            source=rule.source,
            review_status=rule.review_status,
            known_limitations=rule.known_limitations,
        )
        for rule in applicable
        if all(condition_matches(condition, facts) for condition in rule.all_conditions)
    ]
    return RuleEvaluation(
        applicable_rule_ids=[rule.rule_id for rule in applicable], matches=matches
    )
