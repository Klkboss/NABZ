from typing import Literal

from pydantic import Field, field_validator, model_validator

from nabz.triage.ontology import AgeGroup, StrictModel


class FictionalResearchInput(StrictModel):
    simulated: Literal[True]

    @field_validator("simulated", mode="before")
    @classmethod
    def require_boolean(cls, value: object) -> object:
        if value is not True:
            raise ValueError("Fictional examples only")
        return value


class ResearchInput(FictionalResearchInput):
    age_group: AgeGroup | None = None
    sex: Literal["M", "F", "unknown"] | None = None
    evidences: list[str] | None = Field(default=None, max_length=256)


class Candidate(StrictModel):
    pathology: str = Field(min_length=1, max_length=200)
    probability: float = Field(ge=0, le=1, allow_inf_nan=False)


Abstention = Literal[
    "artifact_unavailable",
    "missing_features",
    "unsupported_input",
    "excessive_uncertainty",
    "inference_failure",
]
ProviderName = Literal["Logistic Regression research", "LightGBM research", "unavailable"]


class ResearchPrediction(StrictModel):
    simulated: Literal[True] = True
    clinical_validation: Literal[False] = False
    provider: ProviderName = "unavailable"
    status: Literal["predicted", "abstained"]
    reason: Abstention | None = None
    candidates: list[Candidate] = Field(default_factory=list, max_length=5)
    elapsed_ms: float | None = Field(default=None, ge=0, allow_inf_nan=False)

    @model_validator(mode="after")
    def valid_abstention(self) -> "ResearchPrediction":
        if self.status == "abstained" and (self.candidates or self.reason is None):
            raise ValueError("An abstention may not expose candidate pathologies")
        if self.status == "predicted" and (not self.candidates or self.reason is not None):
            raise ValueError("A prediction requires candidates and no abstention reason")
        return self


class Sample(StrictModel):
    sample_id: str = Field(pattern=r"^[a-z0-9-]+$")
    description: str
    input: ResearchInput


class ArtifactManifest(StrictModel):
    dataset_version: Literal["10.6084/m9.figshare.22687585.v2"]
    model_name: Literal["Logistic Regression", "LightGBM"]
    model_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    feature_names: list[str] = Field(min_length=1, max_length=5000)
    labels: list[str] = Field(min_length=3, max_length=49)
    confidence_threshold: float = Field(gt=0, lt=1)
    margin_threshold: float = Field(gt=0, lt=1)
    samples: list[Sample] = Field(max_length=10)

    @model_validator(mode="after")
    def unique_fields(self) -> "ArtifactManifest":
        if len(set(self.labels)) != len(self.labels) or len(set(self.feature_names)) != len(
            self.feature_names
        ):
            raise ValueError("Duplicate artifact labels or features")
        return self


class SampleRequest(FictionalResearchInput):
    sample_id: str = Field(pattern=r"^[a-z0-9-]+$", max_length=50)


class ResearchStatus(StrictModel):
    state: Literal["available", "artifact_unavailable"]
    provider: ProviderName = "unavailable"
    samples: list["SampleDescriptor"] = Field(default_factory=list)


class SampleDescriptor(StrictModel):
    sample_id: str
    description: str
