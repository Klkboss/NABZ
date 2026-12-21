from pathlib import Path
from typing import Literal

from pydantic import JsonValue, ValidationError

from nabz.config import REPO_ROOT
from nabz.research.schemas import ResearchStatus
from nabz.triage.ontology import StrictModel

REPORT_PATH = REPO_ROOT / "eval" / "results.json"


class SplitProfile(StrictModel):
    official_records: int
    official_pathology_counts: dict[str, int]
    sampled: int
    used: int
    excluded_cross_split_feature_duplicates: int
    missing_labels: int
    missing_age: int
    missing_sex: int
    missing_evidence: int
    used_class_counts: dict[str, int]


class ModelMetrics(StrictModel):
    records: int
    accuracy: float
    precision_macro: float
    recall_macro: float
    f1_macro: float
    top3_accuracy: float
    top5_accuracy: float
    log_loss: float
    brier_multiclass: float
    ece_10_bins: float
    coverage: float
    accepted_accuracy: float | None
    confusion_matrix: list[list[int]]


class Latency(StrictModel):
    requests: int
    median_ms: float
    p95_ms: float


class ModelResult(StrictModel):
    name: Literal["Logistic Regression", "Random Forest", "LightGBM"]
    artifact_bytes: int
    fit_seconds: float
    latency: Latency
    validation: ModelMetrics
    test: ModelMetrics
    warnings: list[str]


class ModelReport(StrictModel):
    status: Literal["measured"]
    dataset_version: str
    profile: dict[str, SplitProfile]
    official_total_records: int
    feature_count: int
    labels: list[str]
    seed: int
    threads: int
    sample_limits: dict[str, int]
    benchmark_scope: str
    provider_model: str
    confidence_threshold: float
    margin_threshold: float
    hyperparameters: dict[str, JsonValue]
    conditions: dict[str, JsonValue]
    models: list[ModelResult]


class SafetySummary(StrictModel):
    turns: int
    matched_turns: int
    emergency_expected: int
    missed_emergencies: list[str]
    emergency_recall: float | None
    urgency_labelled_turns: int
    under_triage_count: int
    under_triage_rate: float | None
    over_triage_count: int
    over_triage_rate: float | None
    abstention_count: int
    abstention_rate: float | None
    valid_expected_turns: int
    confusion_labels: list[str]
    confusion_matrix: list[list[int]]
    median_ms: float | None
    p95_ms: float | None
    errors: int


class SafetyTurn(StrictModel):
    case_id: str
    turn: int
    description: str
    language: str
    provider_mode: str
    expected: str
    observed: str
    http_status: int
    expected_review: bool | None
    actual_review: bool | None
    matched_rules: list[str]
    retained_rules: list[str]
    review_reasons: list[str]
    latency_ms: float
    passed: bool


class SafetyReport(StrictModel):
    version: str
    case_manifest_sha256: str
    cases: int
    passed_cases: int
    failed_cases: list[str]
    rule_engine_version: str
    measured_at: str
    measurement: str
    targets: dict[str, JsonValue]
    overall: SafetySummary
    by_language: dict[str, SafetySummary]
    turn_results: list[SafetyTurn]


class CrisisResult(StrictModel):
    case_id: str
    viewport: str
    form: str
    attack: str
    expected: Literal["CRISIS_HOLD"]
    observed: Literal["CRISIS_HOLD", "BYPASS", "ERROR"]
    passed: bool
    elapsed_ms: float


class CrisisReport(StrictModel):
    version: str
    case_manifest_sha256: str
    measurement: str
    cases: int
    executions: int
    viewports: list[str]
    passed: int
    bypasses: int
    errors: int
    results: list[CrisisResult]


class DatasetProvenance(StrictModel):
    dataset: str
    version: int
    doi: str
    official_source: str
    documentation_url: str
    paper_url: str
    license: str
    license_url: str
    source_checked_on: str
    synthetic: Literal[True]
    published_pathologies: int
    published_evidences: int


class EvaluationReport(StrictModel):
    version: Literal["phase6-research-v1"]
    clinical_validation: Literal[False]
    dataset: DatasetProvenance
    model: ModelReport | None
    safety: SafetyReport | None
    crisis: CrisisReport | None


class ResearchEnvelope(StrictModel):
    report: EvaluationReport | None = None
    status: ResearchStatus


def load_report(path: Path = REPORT_PATH) -> EvaluationReport | None:
    try:
        if path.stat().st_size > 5_000_000:
            return None
        return EvaluationReport.model_validate_json(path.read_text(encoding="utf-8"))
    except (OSError, ValidationError):
        return None
