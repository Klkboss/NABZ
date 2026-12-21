from collections.abc import Mapping
from copy import deepcopy

import pytest
from pydantic import ValidationError

from nabz.triage.arbitration import ProviderSignal, arbitrate, read_provider
from nabz.triage.ontology import AgeGroup, SymptomFact
from nabz.triage.rules import (
    RuleSet,
    SourceReference,
    StateCondition,
    condition_matches,
    evaluate_rules,
    load_rules,
)


def test_rule_source_provenance() -> None:
    # Source page review dates were independently recorded from the actual NHS pages.
    expected = {
        "https://www.nhs.uk/symptoms/shortness-of-breath/": "2024-01-30",
        "https://www.nhs.uk/conditions/heart-attack/": "2026-03-31",
        "https://www.nhs.uk/conditions/stroke/symptoms/": "2024-09-12",
        (
            "https://www.nhs.uk/nhs-services/mental-health-services/"
            "where-to-get-urgent-help-for-mental-health/"
        ): "2026-10-23",
        "https://www.nhs.uk/conditions/common-cold/": "2024-03-22",
        "https://www.nhs.uk/conditions/respiratory-tract-infection/": "2024-12-23",
    }
    rules = load_rules()
    assert rules.fictional_only is True
    assert {rule.source.source_url: rule.source.source_version for rule in rules.rules} == expected
    assert all(rule.review_status == "experimental_unreviewed" for rule in rules.rules)
    assert all(rule.known_limitations and rule.source.intended_context for rule in rules.rules)


@pytest.mark.parametrize(
    "bad_url",
    [
        "http://www.nhs.uk/symptoms/shortness-of-breath/",
        "https://nhs.uk.evil.example/fake",
        "https://www.nhs.uk/",
        "https://user@www.nhs.uk/path",
    ],
)
def test_invalid_source_urls(bad_url: str) -> None:
    source = load_rules().rules[0].source.model_dump()
    source["source_url"] = bad_url
    with pytest.raises(ValidationError):
        SourceReference.model_validate(source)


def test_invalid_source_version_and_catalog_metadata() -> None:
    data = load_rules().model_dump()
    invalid_date = deepcopy(data)
    invalid_date["rules"][0]["source"]["source_version"] = "2024-02-30"
    with pytest.raises(ValidationError):
        RuleSet.model_validate(invalid_date)
    future_date = deepcopy(data)
    future_date["rules"][0]["source"]["source_version"] = "2099-01-01"
    with pytest.raises(ValidationError):
        RuleSet.model_validate(future_date)
    missing_source = deepcopy(data)
    del missing_source["rules"][0]["source"]
    with pytest.raises(ValidationError):
        RuleSet.model_validate(missing_source)
    invented_review = deepcopy(data)
    invented_review["rules"][0]["review_status"] = "clinically_validated"
    with pytest.raises(ValidationError):
        RuleSet.model_validate(invented_review)
    duplicate = deepcopy(data)
    duplicate["rules"].append(duplicate["rules"][0])
    with pytest.raises(ValidationError):
        RuleSet.model_validate(duplicate)
    unsupported_condition = deepcopy(data)
    unsupported_condition["rules"][0]["all_conditions"][0]["symptom_id"] = "invented_symptom"
    with pytest.raises(ValidationError):
        RuleSet.model_validate(unsupported_condition)


def test_self_care_rule_requires_explicit_negative_safety_screen() -> None:
    data = load_rules().model_dump()
    self_care = next(rule for rule in data["rules"] if rule["urgency"] == "SELF_CARE")
    self_care["all_conditions"] = [
        condition
        for condition in self_care["all_conditions"]
        if condition["symptom_id"] != "immediate_safety_risk"
    ]
    with pytest.raises(ValidationError):
        RuleSet.model_validate(data)


def test_self_care_rule_requires_a_positive_supported_pattern() -> None:
    data = load_rules().model_dump()
    self_care = next(rule for rule in data["rules"] if rule["urgency"] == "SELF_CARE")
    self_care["all_conditions"] = [
        condition
        for condition in self_care["all_conditions"]
        if condition["symptom_id"] != "runny_nose"
    ]
    with pytest.raises(ValidationError):
        RuleSet.model_validate(data)


def test_unknown_uncertain_and_negated_facts_never_match_positive_rule() -> None:
    symptom = "severe_breathing_difficulty"
    positive = StateCondition(kind="state", symptom_id=symptom, equals="present")
    negative = StateCondition(kind="state", symptom_id=symptom, equals="absent")
    assert not condition_matches(positive, {})
    assert not condition_matches(negative, {})
    unsure = {symptom: SymptomFact(symptom_id=symptom, state="uncertain")}
    assert not condition_matches(positive, unsure)
    assert not condition_matches(negative, unsure)
    absent = {symptom: SymptomFact(symptom_id=symptom, state="absent")}
    assert condition_matches(negative, absent)
    assert not condition_matches(positive, absent)
    assert evaluate_rules(load_rules(), "adult_18_64", absent).matches == []


def test_emergency_rule_priority_and_provider_cannot_downgrade() -> None:
    facts = {
        key: SymptomFact(symptom_id=key, state="present")
        for key in ("concerning_chest_pain", "unusual_breathlessness")
    }
    evaluation = evaluate_rules(load_rules(), "adult_18_64", facts)
    assert {match.rule_id for match in evaluation.matches} == {
        "E-CHEST-001",
        "U-BREATH-001",
    }
    lower_ml = ProviderSignal(availability="available", proposed_urgency="SOON", eligible=True)
    lower_llm = ProviderSignal(
        availability="available", proposed_urgency="SELF_CARE", eligible=True
    )
    result = arbitrate(evaluation.matches, [], lower_ml, lower_llm)
    assert result.deterministic_urgency == "EMERGENCY"
    assert result.final_urgency == "EMERGENCY"
    assert result.decision_reasons == ["DETERMINISTIC_RULE_MATCH"]


def test_eligible_provider_only_escalates_and_never_authorizes_self_care() -> None:
    none = ProviderSignal(availability="not_configured")
    self_care = ProviderSignal(
        availability="available", proposed_urgency="SELF_CARE", eligible=True
    )
    decision = arbitrate([], [], none, self_care)
    assert decision.final_urgency is None
    assert decision.human_review_required
    ineligible = ProviderSignal(
        availability="available", proposed_urgency="EMERGENCY", eligible=False
    )
    assert arbitrate([], [], ineligible, none).final_urgency is None
    facts = {
        "runny_nose": SymptomFact(symptom_id="runny_nose", state="present"),
        "worsening_symptoms": SymptomFact(symptom_id="worsening_symptoms", state="present"),
    }
    matches = evaluate_rules(load_rules(), "adult_18_64", facts).matches
    higher = ProviderSignal(availability="available", proposed_urgency="URGENT", eligible=True)
    result = arbitrate(matches, [], higher, self_care)
    assert result.deterministic_urgency == "SOON"
    assert result.final_urgency == "URGENT"
    assert "ELIGIBLE_PROVIDER_ESCALATION" in result.decision_reasons


def test_provider_exception_and_untrusted_output() -> None:
    def failing(_: AgeGroup, __: Mapping[str, SymptomFact]) -> ProviderSignal:
        raise ConnectionError("Fictional provider outage")

    def malformed(_: AgeGroup, __: Mapping[str, SymptomFact]) -> ProviderSignal:
        return ProviderSignal.model_construct(
            availability="unavailable", proposed_urgency="SELF_CARE", eligible=True
        )

    for provider in (failing, malformed):
        result = read_provider(provider, "adult_18_64", {})
        assert result.availability == "unavailable"
        decision = arbitrate([], [], result, ProviderSignal(availability="not_configured"))
        assert decision.final_urgency is None
        assert "PROVIDER_UNAVAILABLE" in decision.review_reasons


def test_provider_receives_isolated_fact_copy() -> None:
    facts = {
        "runny_nose": SymptomFact(
            symptom_id="runny_nose", state="present", associated_symptoms=["fever_or_chills"]
        )
    }

    def mutating(_: AgeGroup, copied: Mapping[str, SymptomFact]) -> ProviderSignal:
        copied["runny_nose"].associated_symptoms.clear()
        return ProviderSignal(availability="available")

    assert read_provider(mutating, "adult_18_64", facts).availability == "available"
    assert facts["runny_nose"].associated_symptoms == ["fever_or_chills"]


def test_retained_safety_floor_is_independent_of_current_signals() -> None:
    none = ProviderSignal(availability="not_configured")
    decision = arbitrate([], [], none, none, "EMERGENCY")
    assert decision.final_urgency == "EMERGENCY"
    assert decision.human_review_required
    assert "RETAINED_ESCALATION" in decision.review_reasons
