from nabz.triage.ontology import (
    AGE_GROUPS,
    QUESTIONS,
    SAFETY_SYMPTOMS,
    SELF_CARE_DENIALS,
    AgeGroup,
    Question,
    SymptomFact,
)


def answer_question(symptom_id: str) -> Question:
    return Question(
        question_id=f"{symptom_id}:answer",
        kind="answer",
        symptom_id=symptom_id,
        prompt=QUESTIONS[symptom_id],
        options=["yes", "no", "unsure"],
    )


def unanswered_questions(
    age_group: AgeGroup,
    facts: dict[str, SymptomFact],
    *,
    age_answered: bool,
    soon_matched: bool,
) -> list[Question]:
    questions = [
        answer_question(symptom_id) for symptom_id in SAFETY_SYMPTOMS if symptom_id not in facts
    ]
    if age_group == "unknown" and not age_answered:
        questions.append(
            Question(
                question_id="age_group",
                kind="age_group",
                prompt="Which age group applies to the fictional person?",
                options=list(AGE_GROUPS),
            )
        )

    if age_group == "adult_18_64":
        nasal = facts.get("runny_nose")
        if nasal is None:
            questions.append(answer_question("runny_nose"))
        elif nasal.state == "present" and not soon_matched:
            if nasal.duration_hours is None:
                questions.append(
                    Question(
                        question_id="runny_nose:duration_hours",
                        kind="duration_hours",
                        symptom_id="runny_nose",
                        prompt="How many hours have the nasal symptoms lasted?",
                        options=["unsure"],
                    )
                )
            if nasal.severity is None:
                questions.append(
                    Question(
                        question_id="runny_nose:severity",
                        kind="severity",
                        symptom_id="runny_nose",
                        prompt="How severe are the reported nasal symptoms?",
                        options=["mild", "moderate", "severe", "unsure"],
                    )
                )
            questions.extend(
                answer_question(symptom_id)
                for symptom_id in ("gradual_onset", *SELF_CARE_DENIALS)
                if symptom_id not in facts and symptom_id not in SAFETY_SYMPTOMS
            )

    # Associated identifiers are pointers to questions, never presumed-positive facts.
    asked = {question.symptom_id for question in questions}
    for fact in facts.values():
        for symptom_id in fact.associated_symptoms:
            if symptom_id in QUESTIONS and symptom_id not in facts and symptom_id not in asked:
                questions.append(answer_question(symptom_id))
                asked.add(symptom_id)
    return questions
