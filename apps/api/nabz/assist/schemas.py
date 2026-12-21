from typing import Literal

from pydantic import Field, field_validator, model_validator

from nabz.triage.ontology import QUESTIONS, SeverityValue, StrictModel, SymptomState

Language = Literal["auto", "en", "hi", "hinglish"]
Failure = Literal[
    "not_configured",
    "consent_required",
    "authentication",
    "rate_limited",
    "timeout",
    "unavailable",
    "invalid_output",
    "unsafe_input",
    "invalid_audio",
]
MAX_AUDIO_BYTES = 2 * 1024 * 1024
MAX_AUDIO_BASE64 = ((MAX_AUDIO_BYTES + 2) // 3) * 4


class FictionalRequest(StrictModel):
    simulated: Literal[True]

    @field_validator("simulated", mode="before")
    @classmethod
    def require_boolean(cls, value: object) -> object:
        if value is not True:
            raise ValueError("Fictional examples only")
        return value


class ExtractRequest(FictionalRequest):
    text: str = Field(min_length=1, max_length=500)
    language: Language = "auto"
    cloud_consent: bool = False

    @field_validator("text")
    @classmethod
    def nonblank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Empty input")
        return value


class Evidence(StrictModel):
    start: int = Field(ge=0)
    end: int = Field(gt=0)
    text: str = Field(min_length=1, max_length=500)

    @model_validator(mode="after")
    def valid_span(self) -> "Evidence":
        if self.end - self.start != len(self.text):
            raise ValueError("Invalid evidence span")
        return self


class Observation(StrictModel):
    symptom_id: str
    state: SymptomState
    duration_hours: int | None = Field(default=None, ge=0, le=87600)
    severity: SeverityValue | None = None
    associated_symptoms: list[str] = Field(default_factory=list, max_length=15)
    evidence: Evidence
    origin: Literal["deterministic", "gemini", "ollama"] = "deterministic"

    @model_validator(mode="after")
    def known_and_consistent(self) -> "Observation":
        if self.symptom_id not in QUESTIONS or any(
            s not in QUESTIONS for s in self.associated_symptoms
        ):
            raise ValueError("Unknown symptom identifier")
        if self.symptom_id in self.associated_symptoms or len(set(self.associated_symptoms)) != len(
            self.associated_symptoms
        ):
            raise ValueError("Invalid associations")
        if self.state != "present" and (
            self.duration_hours is not None or self.severity is not None or self.associated_symptoms
        ):
            raise ValueError("Details require a present symptom")
        return self


class Candidate(StrictModel):
    symptom_id: str = Field(json_schema_extra={"enum": list(QUESTIONS)})
    state: Literal["present", "absent", "uncertain"]
    quote: str = Field(min_length=1, max_length=500)
    duration_hours: int | None = Field(default=None, ge=0, le=87600)
    severity: SeverityValue | None = None
    associated_symptoms: list[str] = Field(default_factory=list, max_length=15)

    @field_validator("symptom_id")
    @classmethod
    def known_code(cls, value: str) -> str:
        if value not in QUESTIONS:
            raise ValueError("Unknown symptom identifier")
        return value

    @model_validator(mode="after")
    def valid_details(self) -> "Candidate":
        if any(code not in QUESTIONS for code in self.associated_symptoms):
            raise ValueError("Unknown associated symptom identifier")
        if self.symptom_id in self.associated_symptoms or len(set(self.associated_symptoms)) != len(
            self.associated_symptoms
        ):
            raise ValueError("Invalid association")
        if self.state != "present" and (
            self.duration_hours is not None or self.severity is not None or self.associated_symptoms
        ):
            raise ValueError("Details require a present symptom")
        return self


class CandidateOutput(StrictModel):
    facts: list[Candidate] = Field(max_length=16)


class MissingInformation(StrictModel):
    symptom_id: str
    fields: list[Literal["presence", "duration", "severity", "associated_symptoms"]]


class ExtractionResponse(StrictModel):
    provider: Literal["deterministic", "gemini", "ollama"]
    mode: Literal["deterministic", "live", "fallback"]
    failure: Failure | None = None
    observations: list[Observation] = Field(max_length=16)
    unmapped: list[Evidence] = Field(max_length=16)
    missing_information: list[MissingInformation]
    requires_review: bool
    requires_confirmation: Literal[True] = True


class AssistStatus(StrictModel):
    ai_provider: Literal["deterministic", "gemini", "ollama"]
    ai_configured: bool
    speech_provider: Literal["demo", "sarvam"]
    speech_configured: bool


class DemoTranscriptRequest(FictionalRequest):
    language: Language = "auto"


class TranscribeRequest(DemoTranscriptRequest):
    cloud_consent: bool
    mime_type: Literal["audio/wav"]
    duration_ms: int = Field(gt=0, le=30000)
    audio_base64: str = Field(min_length=4, max_length=MAX_AUDIO_BASE64)


class TranscriptResponse(StrictModel):
    mode: Literal["live", "simulated", "unavailable"]
    provider: Literal["sarvam", "demo"]
    transcript: str | None = Field(default=None, max_length=500)
    failure: Failure | None = None


class SpeechRequest(FictionalRequest):
    template_id: str = Field(min_length=1, max_length=100)
    language: Literal["en", "hi"]
    cloud_consent: bool = False


class SpeechResponse(StrictModel):
    mode: Literal["live", "device"]
    provider: Literal["sarvam", "browser"]
    text: str
    audio_base64: str | None = Field(default=None, max_length=MAX_AUDIO_BASE64)
    failure: Failure | None = None
