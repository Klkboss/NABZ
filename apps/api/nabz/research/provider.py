import hashlib
import importlib
import json
import math
from collections.abc import Mapping
from pathlib import Path
from threading import RLock
from time import perf_counter_ns
from typing import Any

from nabz.research.data import feature_values
from nabz.research.schemas import (
    Abstention,
    ArtifactManifest,
    Candidate,
    ProviderName,
    ResearchInput,
    ResearchPrediction,
    ResearchStatus,
    SampleDescriptor,
)
from nabz.research.train import ARTIFACT_ROOT
from nabz.triage.arbitration import ProviderSignal
from nabz.triage.ontology import AgeGroup, SymptomFact


def provider_name(manifest: ArtifactManifest) -> ProviderName:
    return (
        "Logistic Regression research"
        if manifest.model_name == "Logistic Regression"
        else "LightGBM research"
    )


def abstain(
    reason: Abstention, elapsed_ms: float | None = None, provider: ProviderName = "unavailable"
) -> ResearchPrediction:
    return ResearchPrediction(
        status="abstained", reason=reason, elapsed_ms=elapsed_ms, provider=provider
    )


def interpret_probabilities(
    probabilities: list[float], manifest: ArtifactManifest, elapsed_ms: float
) -> ResearchPrediction:
    if (
        len(probabilities) != len(manifest.labels)
        or any(not math.isfinite(p) or p < 0 or p > 1 for p in probabilities)
        or not math.isclose(sum(probabilities), 1.0, abs_tol=1e-5)
    ):
        return abstain("inference_failure", elapsed_ms, provider_name(manifest))
    ranking = sorted(
        zip(manifest.labels, probabilities, strict=True), key=lambda pair: (-pair[1], pair[0])
    )
    if (
        ranking[0][1] < manifest.confidence_threshold
        or ranking[0][1] - ranking[1][1] < manifest.margin_threshold
    ):
        return abstain("excessive_uncertainty", elapsed_ms, provider_name(manifest))
    return ResearchPrediction(
        status="predicted",
        elapsed_ms=elapsed_ms,
        provider=provider_name(manifest),
        candidates=[Candidate(pathology=label, probability=p) for label, p in ranking[:5]],
    )


class DifferentialResearchProvider:
    """Native numeric logistic or LightGBM artifact, loaded only for judge research."""

    def __init__(self, directory: Path | None = None) -> None:
        # Prefer explicitly generated local artifacts. A fresh source-only demo has
        # the same verified native snapshot used by the recorded Phase 6 report.
        self.directory = directory if directory is not None else ARTIFACT_ROOT
        self._bundled_fallback = directory is None
        self._lock = RLock()
        self._stamp: tuple[str, int, int, int, int] | None = None
        self._manifest: ArtifactManifest | None = None
        self._manifest_digest: str | None = None
        self._booster: Any = None
        self._vocabulary: dict[str, int] = {}

    def _load(self) -> ArtifactManifest | None:
        directory = self.directory
        if self._bundled_fallback and not (directory / "manifest.json").exists():
            directory = Path(__file__).resolve().parent / "bundled"
        manifest_path = directory / "manifest.json"
        try:
            manifest_stat = manifest_path.stat()
            if manifest_stat.st_size > 1_000_000:
                raise ValueError("Unexpected manifest size")
            raw_manifest = manifest_path.read_bytes()
            manifest_digest = hashlib.sha256(raw_manifest).hexdigest()
            manifest = (
                self._manifest
                if self._manifest is not None and self._manifest_digest == manifest_digest
                else ArtifactManifest.model_validate_json(raw_manifest)
            )
            model_path = directory / (
                "lightgbm.txt" if manifest.model_name == "LightGBM" else "logistic.json"
            )
            model_stat = model_path.stat()
            stamp = (
                str(directory),
                model_stat.st_mtime_ns,
                model_stat.st_size,
                manifest_stat.st_mtime_ns,
                manifest_stat.st_size,
            )
            if (
                self._stamp == stamp
                and self._manifest_digest == manifest_digest
                and self._manifest is not None
            ):
                return self._manifest
            if model_stat.st_size > 100_000_000:
                raise ValueError("Unexpected artifact size")
            with model_path.open("rb") as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != manifest.model_sha256:
                    raise ValueError("Artifact checksum mismatch")
            if manifest.model_name == "LightGBM":
                lightgbm = importlib.import_module("lightgbm")
                booster = lightgbm.Booster(model_file=str(model_path))
                if booster.num_feature() != len(
                    manifest.feature_names
                ) or booster.num_model_per_iteration() != len(manifest.labels):
                    raise ValueError("Artifact model/schema mismatch")
            else:
                np = importlib.import_module("numpy")
                raw = json.loads(model_path.read_text(encoding="utf-8"))
                coefficients = np.asarray(raw["coefficients"], dtype=np.float64)
                intercepts = np.asarray(raw["intercepts"], dtype=np.float64)
                if (
                    coefficients.shape != (len(manifest.labels), len(manifest.feature_names))
                    or intercepts.shape != (len(manifest.labels),)
                    or not np.isfinite(coefficients).all()
                    or not np.isfinite(intercepts).all()
                ):
                    raise ValueError("Invalid logistic artifact dimensions or values")
                booster = (coefficients, intercepts)
            self._stamp, self._manifest, self._booster = stamp, manifest, booster
            self._manifest_digest = manifest_digest
            self._vocabulary = {feature: i for i, feature in enumerate(manifest.feature_names)}
            return manifest
        except Exception:
            # Optional native dependencies or operator-generated artifacts may be absent.
            self._stamp = self._manifest = self._booster = self._manifest_digest = None
            self._vocabulary = {}
            return None

    def status(self) -> ResearchStatus:
        with self._lock:
            manifest = self._load()
            if manifest is None:
                return ResearchStatus(state="artifact_unavailable")
            return ResearchStatus(
                state="available",
                provider=provider_name(manifest),
                samples=[
                    SampleDescriptor(sample_id=sample.sample_id, description=sample.description)
                    for sample in manifest.samples
                ],
            )

    def predict(self, request: ResearchInput) -> ResearchPrediction:
        with self._lock:
            manifest = self._load()
            if manifest is None:
                return abstain("artifact_unavailable")
            return self._predict_loaded(request, manifest)

    def _predict_loaded(
        self, request: ResearchInput, manifest: ArtifactManifest
    ) -> ResearchPrediction:
        group, sex, evidence = request.age_group, request.sex, request.evidences
        if group is None or group == "unknown" or sex is None or sex == "unknown" or not evidence:
            return abstain("missing_features", provider=provider_name(manifest))
        features = feature_values(group, sex, evidence)
        if any(feature not in self._vocabulary for feature in features):
            return abstain("unsupported_input", provider=provider_name(manifest))
        start = perf_counter_ns()
        try:
            indices = sorted(self._vocabulary[feature] for feature in features)
            if manifest.model_name == "LightGBM":
                sparse = importlib.import_module("scipy.sparse")
                matrix = sparse.csr_matrix(
                    ([1.0] * len(indices), ([0] * len(indices), indices)),
                    shape=(1, len(manifest.feature_names)),
                )
                values = self._booster.predict(matrix, num_threads=2)[0]
            else:
                np = importlib.import_module("numpy")
                coefficients, intercepts = self._booster
                # All supported features are binary. Accumulate in the same sorted
                # order as the sparse dot product without allocating a CSR matrix.
                logits = np.zeros(len(manifest.labels), dtype=np.float64)
                for index in indices:
                    logits += coefficients[:, index]
                logits += intercepts
                values = np.exp(logits - logits.max())
                values /= values.sum()
            probabilities = [float(value) for value in values]
            return interpret_probabilities(
                probabilities, manifest, (perf_counter_ns() - start) / 1e6
            )
        except Exception:
            return abstain("inference_failure", provider=provider_name(manifest))

    def predict_sample(self, sample_id: str) -> ResearchPrediction:
        with self._lock:
            manifest = self._load()
            if manifest is None:
                return abstain("artifact_unavailable")
            sample = next(
                (sample for sample in manifest.samples if sample.sample_id == sample_id), None
            )
            return (
                self._predict_loaded(sample.input, manifest)
                if sample
                else abstain("unsupported_input", provider=provider_name(manifest))
            )

    def __call__(self, _: AgeGroup, __: Mapping[str, SymptomFact]) -> ProviderSignal:
        # SignalProvider-compatible fail-closed adapter. The triage vocabulary has no
        # clinically reviewed mapping to DDXPlus, and no disease probability has
        # authority to emit urgency. This adapter is never installed in triage.
        return ProviderSignal(availability="unavailable")
