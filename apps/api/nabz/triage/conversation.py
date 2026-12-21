from dataclasses import dataclass, field, replace
from typing import Literal

from nabz.triage.arbitration import (
    ProviderSignal,
    ReviewReason,
    SignalProvider,
    arbitrate,
    read_provider,
    strongest,
)
from nabz.triage.followup import unanswered_questions
from nabz.triage.ontology import (
    QUESTIONS,
    SAFETY_SYMPTOMS,
    AgeGroup,
    Question,
    SymptomFact,
    SymptomUpdate,
    Urgency,
)
from nabz.triage.rules import RuleMatch, RuleSet, evaluate_rules
from nabz.triage.schemas import DecisionTrace, TurnRequest

ConversationState = Literal["AWAITING_ANSWER", "HUMAN_REVIEW", "ESCALATED", "COMPLETE"]


@dataclass
class SessionState:
    age_group: AgeGroup = "unknown"
    age_answered: bool = False
    simulate_provider_outage: bool = False
    revision: int = 0
    facts: dict[str, SymptomFact] = field(default_factory=dict)
    conflicting_symptoms: set[str] = field(default_factory=set)
    conflicting_age_group: bool = False
    safety_correction: bool = False
    retained_urgency: Urgency | None = None
    retained_matches: dict[str, RuleMatch] = field(default_factory=dict)


@dataclass(frozen=True)
class TurnEvaluation:
    session: SessionState
    trace: DecisionTrace
    conversation_state: ConversationState
    next_question: Question | None


def apply_age_update(session: SessionState, request: TurnRequest) -> None:
    age_group = request.age_group
    if age_group is None:
        return
    session.age_answered = True
    if request.correct_age_group:
        session.age_group = age_group
        session.conflicting_age_group = False
    elif session.age_group != "unknown" and session.age_group != age_group:
        session.age_group = "unknown"
        session.conflicting_age_group = True
    elif not session.conflicting_age_group:
        session.age_group = age_group


def apply_symptom_update(session: SessionState, update: SymptomUpdate) -> None:
    incoming = update.to_fact()
    key = incoming.symptom_id
    previous = session.facts.get(key)
    if update.action == "correct":
        if (
            key in SAFETY_SYMPTOMS
            and previous is not None
            and previous.state == "present"
            and incoming.state != "present"
        ):
            session.safety_correction = True
        session.facts[key] = incoming
        session.conflicting_symptoms.discard(key)
        return
    if previous is None or previous.state == "uncertain":
        session.facts[key] = incoming
        return
    if previous.state != incoming.state:
        session.conflicting_symptoms.add(key)
        # Retain any positive assertion until an explicit correction. Negative or
        # uncertain repetition cannot erase a safety signal within the same turn.
        if incoming.state == "present":
            session.facts[key] = incoming
        return
    if incoming.state != "present":
        return

    old_duration, new_duration = previous.duration_hours, incoming.duration_hours
    old_severity, new_severity = previous.severity, incoming.severity
    if (
        old_duration not in (None, "unsure")
        and new_duration is not None
        and old_duration != new_duration
    ) or (
        old_severity not in (None, "unsure")
        and new_severity is not None
        and old_severity != new_severity
    ):
        session.conflicting_symptoms.add(key)
    duration = new_duration if old_duration in (None, "unsure") else old_duration
    severity = new_severity if old_severity in (None, "unsure") else old_severity
    session.facts[key] = SymptomFact(
        symptom_id=key,
        state="present",
        duration_hours=duration if duration is not None else old_duration,
        severity=severity if severity is not None else old_severity,
        associated_symptoms=list(
            dict.fromkeys([*previous.associated_symptoms, *incoming.associated_symptoms])
        ),
    )


def unsupported_identifiers(facts: dict[str, SymptomFact]) -> list[str]:
    identifiers = set(facts)
    for fact in facts.values():
        identifiers.update(fact.associated_symptoms)
    return sorted(identifiers.difference(QUESTIONS))


def collect_review_reasons(
    session: SessionState,
    questions: list[Question],
    unsupported: list[str],
    matches: list[RuleMatch],
) -> list[ReviewReason]:
    reasons: list[ReviewReason] = []
    if questions:
        reasons.append("MISSING_INFORMATION")
    if session.age_group == "unknown" or any(
        fact.state == "uncertain" or fact.severity == "unsure" or fact.duration_hours == "unsure"
        for fact in session.facts.values()
    ):
        reasons.append("UNCERTAIN_INFORMATION")
    if session.conflicting_symptoms or session.conflicting_age_group:
        reasons.append("CONFLICTING_INFORMATION")
    if unsupported:
        reasons.append("UNSUPPORTED_SYMPTOM")
    if session.age_group not in ("unknown", "adult_18_64"):
        reasons.append("UNSUPPORTED_POPULATION")
    if session.safety_correction:
        reasons.append("SAFETY_CORRECTION")
    present = {fact.symptom_id for fact in session.facts.values() if fact.state == "present"}
    if "higher_risk_context" in present:
        reasons.append("HIGHER_RISK_CONTEXT")
    if present.intersection({"other_symptoms", "chest_discomfort", "fever_or_chills"}):
        reasons.append("OTHER_CONCERNS")
    if not matches and not questions:
        reasons.append("OUTSIDE_SUPPORTED_PATTERN")
    return reasons


def retain_rule_escalations(session: SessionState, matches: list[RuleMatch]) -> None:
    safety_matches = [match for match in matches if match.urgency in ("EMERGENCY", "URGENT")]
    for match in safety_matches:
        session.retained_matches[match.rule_id] = match
    candidates = [match.urgency for match in safety_matches]
    if session.retained_urgency is not None:
        candidates.append(session.retained_urgency)
    session.retained_urgency = strongest(candidates)


def evaluate_turn(
    previous: SessionState,
    request: TurnRequest,
    rules: RuleSet,
    *,
    ml_provider: SignalProvider | None = None,
    llm_provider: SignalProvider | None = None,
) -> TurnEvaluation:
    # Work on a copy so an audit or validation failure cannot partially update a session.
    session = replace(
        previous,
        facts=previous.facts.copy(),
        conflicting_symptoms=previous.conflicting_symptoms.copy(),
        retained_matches=previous.retained_matches.copy(),
        revision=previous.revision + 1,
    )
    apply_age_update(session, request)
    for update in request.updates:
        if update.action == "correct":
            # Even a same-turn correction cannot erase a previously asserted danger sign.
            retain_rule_escalations(
                session, evaluate_rules(rules, session.age_group, session.facts).matches
            )
        apply_symptom_update(session, update)

    evaluation = evaluate_rules(rules, session.age_group, session.facts)
    questions = unanswered_questions(
        session.age_group,
        session.facts,
        age_answered=session.age_answered,
        soon_matched=any(match.urgency == "SOON" for match in evaluation.matches),
    )
    unsupported = unsupported_identifiers(session.facts)
    review_reasons = collect_review_reasons(session, questions, unsupported, evaluation.matches)

    if session.simulate_provider_outage:
        ml = llm = ProviderSignal(availability="unavailable")
    else:
        ml = read_provider(ml_provider, session.age_group, session.facts)
        llm = read_provider(llm_provider, session.age_group, session.facts)
    prior_floor = session.retained_urgency
    retained = list(session.retained_matches.values())
    choice = arbitrate(evaluation.matches, review_reasons, ml, llm, prior_floor)

    # Safety floors persist for the lifetime of a session, including corrected emergencies.
    if choice.final_urgency in ("EMERGENCY", "URGENT"):
        session.retained_urgency = strongest(
            [urgency for urgency in (prior_floor, choice.final_urgency) if urgency is not None]
        )
        retain_rule_escalations(session, evaluation.matches)

    confirmed = [
        fact
        for key, fact in session.facts.items()
        if key not in session.conflicting_symptoms and fact.state != "uncertain"
    ]
    uncertain = [
        fact
        for key, fact in session.facts.items()
        if key not in session.conflicting_symptoms and fact.state == "uncertain"
    ]
    conflicts = [fact for key, fact in session.facts.items() if key in session.conflicting_symptoms]
    sources = {
        (match.source.source_url, match.source.source_version): match.source
        for match in [*evaluation.matches, *retained]
    }
    trace = DecisionTrace(
        rule_engine_version=rules.version,
        age_group=session.age_group,
        confirmed_facts=confirmed,
        uncertain_facts=uncertain,
        conflicting_facts=conflicts,
        conflicting_age_group=session.conflicting_age_group,
        unanswered_questions=questions,
        unsupported_symptom_ids=unsupported,
        applicable_rule_ids=evaluation.applicable_rule_ids,
        matched_rules=evaluation.matches,
        retained_rule_matches=retained,
        source_references=list(sources.values()),
        ml_signal=ml,
        llm_signal=llm,
        deterministic_urgency=choice.deterministic_urgency,
        retained_safety_urgency=prior_floor,
        final_urgency=choice.final_urgency,
        human_review_required=choice.human_review_required,
        review_reasons=choice.review_reasons,
        decision_reasons=choice.decision_reasons,
    )
    conversation_state: ConversationState
    next_question = None
    if choice.final_urgency in ("EMERGENCY", "URGENT"):
        conversation_state = "ESCALATED"
    elif questions:
        conversation_state = "AWAITING_ANSWER"
        next_question = questions[0]
    elif choice.human_review_required:
        conversation_state = "HUMAN_REVIEW"
    else:
        conversation_state = "COMPLETE"
    return TurnEvaluation(session, trace, conversation_state, next_question)
