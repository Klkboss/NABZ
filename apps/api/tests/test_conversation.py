from uuid import uuid4

from nabz.triage.conversation import SessionState, evaluate_turn
from nabz.triage.ontology import SymptomUpdate
from nabz.triage.rules import load_rules
from nabz.triage.schemas import TurnRequest


def test_followup_order_and_explicit_unsure_resolution() -> None:
    rules = load_rules()
    session_id = str(uuid4())
    first = evaluate_turn(
        SessionState(), TurnRequest(session_id=session_id, expected_revision=0), rules
    )
    assert first.next_question is not None
    assert first.next_question.symptom_id == "severe_breathing_difficulty"
    assert first.trace.final_urgency is None
    second = evaluate_turn(
        first.session,
        TurnRequest(
            session_id=session_id,
            expected_revision=1,
            updates=[SymptomUpdate(symptom_id="severe_breathing_difficulty", answer="unsure")],
        ),
        rules,
    )
    assert second.next_question is not None
    assert second.next_question.symptom_id == "concerning_chest_pain"
    assert second.trace.uncertain_facts[0].state == "uncertain"
    assert "UNCERTAIN_INFORMATION" in second.trace.review_reasons
    corrected = evaluate_turn(
        second.session,
        TurnRequest(
            session_id=session_id,
            expected_revision=2,
            updates=[
                SymptomUpdate(
                    symptom_id="severe_breathing_difficulty", answer="no", action="correct"
                )
            ],
        ),
        rules,
    )
    assert corrected.trace.confirmed_facts[0].state == "absent"
    assert corrected.trace.uncertain_facts == []


def test_association_does_not_imply_a_symptom_fact() -> None:
    result = evaluate_turn(
        SessionState(age_group="adult_18_64", age_answered=True),
        TurnRequest(
            session_id=str(uuid4()),
            expected_revision=0,
            updates=[
                SymptomUpdate(
                    symptom_id="runny_nose",
                    answer="yes",
                    associated_symptoms=["unusual_breathlessness"],
                )
            ],
        ),
        load_rules(),
    )
    assert "unusual_breathlessness" not in result.session.facts
    assert result.trace.final_urgency is None
    assert any(q.symptom_id == "unusual_breathlessness" for q in result.trace.unanswered_questions)


def test_age_conflict_requires_explicit_correction() -> None:
    rules = load_rules()
    sid = str(uuid4())
    conflict = evaluate_turn(
        SessionState(age_group="adult_18_64", age_answered=True),
        TurnRequest(session_id=sid, expected_revision=0, age_group="child"),
        rules,
    )
    assert conflict.trace.conflicting_age_group
    assert conflict.trace.age_group == "unknown"
    assert "CONFLICTING_INFORMATION" in conflict.trace.review_reasons
    corrected = evaluate_turn(
        conflict.session,
        TurnRequest(session_id=sid, expected_revision=1, age_group="child", correct_age_group=True),
        rules,
    )
    assert not corrected.trace.conflicting_age_group
    assert corrected.trace.age_group == "child"
    assert "UNSUPPORTED_POPULATION" in corrected.trace.review_reasons


def test_duration_and_severity_follow_up_merge_without_erasing_known_facts() -> None:
    sid = str(uuid4())
    rules = load_rules()
    first = evaluate_turn(
        SessionState(age_group="adult_18_64", age_answered=True),
        TurnRequest(
            session_id=sid,
            expected_revision=0,
            updates=[SymptomUpdate(symptom_id="runny_nose", answer="yes", duration_hours=72)],
        ),
        rules,
    )
    second = evaluate_turn(
        first.session,
        TurnRequest(
            session_id=sid,
            expected_revision=1,
            updates=[SymptomUpdate(symptom_id="runny_nose", answer="yes", severity="unsure")],
        ),
        rules,
    )
    assert second.session.facts["runny_nose"].duration_hours == 72
    assert second.session.facts["runny_nose"].severity == "unsure"
    assert "UNCERTAIN_INFORMATION" in second.trace.review_reasons
    assert all(
        question.question_id != "runny_nose:severity"
        for question in second.trace.unanswered_questions
    )
