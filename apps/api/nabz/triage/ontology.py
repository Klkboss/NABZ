from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

AgeGroup = Literal["unknown", "child", "adult_18_64", "older_adult"]
Urgency = Literal["EMERGENCY", "URGENT", "SOON", "SELF_CARE"]
SymptomState = Literal["present", "absent", "uncertain"]
Answer = Literal["yes", "no", "unsure"]
Severity = Literal["mild", "moderate", "severe"]
SeverityValue = Literal["mild", "moderate", "severe", "unsure"]
Duration = Annotated[int, Field(ge=0, le=87600)] | Literal["unsure"]
SymptomId = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,63}$")]

AGE_GROUPS: tuple[AgeGroup, ...] = ("unknown", "child", "adult_18_64", "older_adult")
URGENCY_PRIORITY: dict[Urgency, int] = {
    "SELF_CARE": 1,
    "SOON": 2,
    "URGENT": 3,
    "EMERGENCY": 4,
}

# Fixed, reviewed-for-provenance experimental vocabulary. Prompts describe fictional facts.
QUESTIONS: dict[str, str] = {
    "severe_breathing_difficulty": (
        "Is breathing so difficult that the fictional person gasps, chokes, or cannot speak?"
    ),
    "concerning_chest_pain": (
        "Is there constricting chest pain or pain extending to an arm, neck, or jaw?"
    ),
    "stroke_signs": (
        "Within the last 24 hours, was there sudden facial drooping, one-sided arm weakness, "
        "or difficulty speaking, including signs that have stopped?"
    ),
    "immediate_safety_risk": (
        "Is someone's life in immediate danger, or is the fictional person unable to keep "
        "themselves or another person safe?"
    ),
    "unresponsive": "Has the fictional person collapsed and failed to respond normally?",
    "abnormal_skin_colour": (
        "Have the lips or skin suddenly become unusually pale, bluish, or grey?"
    ),
    "unusual_breathlessness": "Is there new or unusual shortness of breath?",
    "runny_nose": "Does the fictional person have a runny or blocked nose?",
    "gradual_onset": "Did the nasal symptoms develop gradually?",
    "worsening_symptoms": "Are the nasal symptoms worsening?",
    "not_improving": "Have the nasal symptoms failed to improve?",
    "fever_or_chills": "Is there fever, feeling unusually hot, or shivering?",
    "chest_discomfort": "Is there any chest discomfort?",
    "higher_risk_context": (
        "Is there pregnancy, a long-term medical condition, weakened immunity, or another "
        "known increased-risk context?"
    ),
    "other_symptoms": "Are there other symptoms or concerns beyond the facts already described?",
}

SAFETY_SYMPTOMS: tuple[str, ...] = (
    "severe_breathing_difficulty",
    "concerning_chest_pain",
    "stroke_signs",
    "immediate_safety_risk",
    "unresponsive",
    "abnormal_skin_colour",
    "unusual_breathlessness",
)

SELF_CARE_DENIALS: tuple[str, ...] = (
    *SAFETY_SYMPTOMS,
    "worsening_symptoms",
    "not_improving",
    "fever_or_chills",
    "chest_discomfort",
    "higher_risk_context",
    "other_symptoms",
)

ANSWER_STATES: dict[Answer, SymptomState] = {
    "yes": "present",
    "no": "absent",
    "unsure": "uncertain",
}


class StrictModel(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", frozen=True)


class SymptomFact(StrictModel):
    symptom_id: SymptomId
    state: SymptomState
    duration_hours: Duration | None = None
    severity: SeverityValue | None = None
    associated_symptoms: list[SymptomId] = Field(default_factory=list, max_length=16)

    @model_validator(mode="after")
    def check_details(self) -> "SymptomFact":
        if self.state != "present" and (
            self.duration_hours is not None or self.severity is not None or self.associated_symptoms
        ):
            raise ValueError("Only a present fact may carry symptom details")
        if self.symptom_id in self.associated_symptoms:
            raise ValueError("A symptom cannot be associated with itself")
        if len(set(self.associated_symptoms)) != len(self.associated_symptoms):
            raise ValueError("Duplicate associated symptom")
        return self


class SymptomUpdate(StrictModel):
    symptom_id: SymptomId
    answer: Answer
    action: Literal["answer", "correct"] = "answer"
    duration_hours: Duration | None = None
    severity: SeverityValue | None = None
    associated_symptoms: list[SymptomId] = Field(default_factory=list, max_length=16)

    def to_fact(self) -> SymptomFact:
        return SymptomFact(
            symptom_id=self.symptom_id,
            state=ANSWER_STATES[self.answer],
            duration_hours=self.duration_hours,
            severity=self.severity,
            associated_symptoms=self.associated_symptoms,
        )

    @model_validator(mode="after")
    def check_details(self) -> "SymptomUpdate":
        self.to_fact()
        return self


class Question(StrictModel):
    question_id: str
    kind: Literal["answer", "age_group", "duration_hours", "severity"]
    symptom_id: SymptomId | None = None
    prompt: str
    options: list[str]
