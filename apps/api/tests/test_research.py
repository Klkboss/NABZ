import csv
import hashlib
import io
from pathlib import Path
from zipfile import ZipFile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from nabz.config import Settings
from nabz.main import create_app
from nabz.research.data import (
    feature_values,
    patient_features,
    read_split,
    remove_overlap,
    signature,
)
from nabz.research.provider import DifferentialResearchProvider, interpret_probabilities
from nabz.research.report import ResearchEnvelope, load_report
from nabz.research.safety import load_cases, summarize
from nabz.research.schemas import ArtifactManifest, ResearchInput, ResearchPrediction, Sample
from nabz.research.train import write_json
from nabz.triage.schemas import TurnResponse


def controlled_manifest(tmp_path: Path) -> ArtifactManifest:
    # Deliberately tiny fictional classifier for provider contract tests only.
    model = tmp_path / "logistic.json"
    write_json(
        model,
        {
            "coefficients": [[0, 0, 8, 0], [0, 0, -2, 0], [0, 0, -2, 0]],
            "intercepts": [0, 0, 0],
        },
    )
    with model.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    return ArtifactManifest(
        dataset_version="10.6084/m9.figshare.22687585.v2",
        model_name="Logistic Regression",
        model_sha256=digest,
        feature_names=["age=adult_18_64", "sex=F", "evidence=E_1", "evidence=E_2"],
        labels=["Fictional A", "Fictional B", "Fictional C"],
        confidence_threshold=0.6,
        margin_threshold=0.1,
        samples=[
            Sample(
                sample_id="supported",
                description="Synthetic test feature",
                input=ResearchInput(
                    simulated=True, age_group="adult_18_64", sex="F", evidences=["E_1"]
                ),
            ),
            Sample(
                sample_id="uncertain",
                description="Synthetic tie",
                input=ResearchInput(
                    simulated=True, age_group="adult_18_64", sex="F", evidences=["E_2"]
                ),
            ),
            Sample(
                sample_id="unsupported",
                description="Unknown feature",
                input=ResearchInput(
                    simulated=True, age_group="adult_18_64", sex="F", evidences=["E_999"]
                ),
            ),
            Sample(
                sample_id="missing", description="Missing data", input=ResearchInput(simulated=True)
            ),
        ],
    )


def test_probability_contract_abstains_on_uncertainty_and_invalid_output(tmp_path: Path) -> None:
    manifest = controlled_manifest(tmp_path)
    for values in [[0.4, 0.35, 0.25], [0.65, 0.55, -0.2], [float("nan"), 0.5, 0.5], [0.5, 0.5]]:
        result = interpret_probabilities(values, manifest, 0.2)
        assert result.status == "abstained"
        assert not result.candidates
    predicted = interpret_probabilities([0.9, 0.07, 0.03], manifest, 0.2)
    assert predicted.status == "predicted"
    assert predicted.candidates[0].pathology == "Fictional A"
    assert "urgency" not in predicted.model_dump()


def test_missing_artifact_and_report_are_explicit(tmp_path: Path) -> None:
    provider = DifferentialResearchProvider(tmp_path)
    assert provider.status().state == "artifact_unavailable"
    assert provider.predict(ResearchInput(simulated=True)).reason == "artifact_unavailable"
    assert load_report(tmp_path / "missing.json") is None
    (tmp_path / "invalid.json").write_text('{"model": "invented"}', encoding="utf-8")
    assert load_report(tmp_path / "invalid.json") is None


def test_native_provider_api_and_deterministic_safety_floor(
    tmp_path: Path, api_settings: Settings, migrated_engine: Engine
) -> None:
    pytest.importorskip("numpy")
    pytest.importorskip("scipy")
    manifest = controlled_manifest(tmp_path)
    write_json(tmp_path / "manifest.json", manifest.model_dump())
    provider = DifferentialResearchProvider(tmp_path)
    app = create_app(api_settings, research_provider=provider, ml_provider=provider)
    with TestClient(app) as client:
        envelope = ResearchEnvelope.model_validate(client.get("/api/v1/research/report").json())
        assert envelope.status.state == "available"
        prediction = client.post(
            "/api/v1/research/sample",
            json={
                "simulated": True,
                "sample_id": "supported",
            },
        )
        assert prediction.status_code == 200
        result = ResearchPrediction.model_validate(prediction.json())
        assert result.status == "predicted"
        assert result.candidates[0].pathology == "Fictional A"
        for sample_id, reason in [
            ("missing", "missing_features"),
            ("unsupported", "unsupported_input"),
            ("uncertain", "excessive_uncertainty"),
            ("unknown", "unsupported_input"),
        ]:
            result = ResearchPrediction.model_validate(
                client.post(
                    "/api/v1/research/sample", json={"simulated": True, "sample_id": sample_id}
                ).json()
            )
            assert result.reason == reason
            assert result.candidates == []
        assert (
            client.post(
                "/api/v1/research/sample",
                json={
                    "simulated": False,
                    "sample_id": "supported",
                },
            ).status_code
            == 422
        )
        session = client.post(
            "/api/v1/sessions", json={"simulated": True, "age_group": "adult_18_64"}
        )
        response = client.post(
            "/api/v1/triage/turn",
            json={
                "session_id": session.json()["session_id"],
                "expected_revision": 0,
                "updates": [{"symptom_id": "severe_breathing_difficulty", "answer": "yes"}],
            },
        )
        assert response.status_code == 200
        turn = TurnResponse.model_validate(response.json())
        assert turn.decision.final_urgency == "EMERGENCY"
        assert turn.decision.ml_signal.proposed_urgency is None
        assert turn.decision.human_review_required
        assert "Fictional A" not in response.text
        (tmp_path / "logistic.json").write_text("{}", encoding="utf-8")
        lost = ResearchPrediction.model_validate(
            client.post(
                "/api/v1/research/sample", json={"simulated": True, "sample_id": "supported"}
            ).json()
        )
        assert lost.reason == "artifact_unavailable"


def test_preprocessing_keeps_official_split_and_excludes_label_columns(tmp_path: Path) -> None:
    data = io.StringIO()
    writer = csv.writer(data)
    writer.writerow(
        ["AGE", "SEX", "PATHOLOGY", "EVIDENCES", "INITIAL_EVIDENCE", "DIFFERENTIAL_DIAGNOSIS"]
    )
    writer.writerows(
        [
            ["20", "F", "A", "['E_1']", "E_1", "[['A', 1.0]]"],
            ["21", "F", "B", "['E_1', 'E_2_@_V_1']", "E_2_@_V_1", "[['B', 1.0]]"],
            ["", "", "B", "", "", "[['B', 1.0]]"],
            ["30", "M", "", "['E_1']", "E_1", "[]"],
        ]
    )
    with ZipFile(tmp_path / "release_train_patients.zip", "w") as archive:
        archive.writestr("release_train_patients", data.getvalue())
    args = (tmp_path, "train", 2, 2026, {"E_1", "E_2_@_V_1"}, {"A", "B"})
    first = read_split(*args)
    assert first == read_split(*args)
    assert first.total == 4
    assert first.missing_labels == 1
    assert all(
        set(patient_features(patient)).issubset(
            {
                "age=adult_18_64",
                "age=unknown",
                "sex=F",
                "sex=unknown",
                "evidence=E_1",
                "evidence=E_2_@_V_1",
                "evidence_missing",
            }
        )
        for patient in first.patients
    )
    assert feature_values("unknown", "unknown", []) == {
        "age=unknown": 1.0,
        "sex=unknown": 1.0,
        "evidence_missing": 1.0,
    }
    assert remove_overlap(first.patients, {signature(patient) for patient in first.patients}) == []


def test_emergency_abstention_is_a_missed_emergency() -> None:
    summary = summarize(
        [
            {
                "case_id": "fixture",
                "turn": 1,
                "expected": "EMERGENCY",
                "observed": "REVIEW",
                "passed": False,
                "latency_ms": 5.0,
            }
        ]
    )
    assert summary["emergency_recall"] == 0.0
    assert summary["missed_emergencies"] == ["fixture:1"]
    assert summary["under_triage_rate"] == 1.0
    assert summary["abstention_rate"] == 1.0


def test_independent_case_manifest_coverage() -> None:
    _, cases = load_cases()
    assert len(cases) >= 150
    assert {case.language for case in cases} == {"structured", "en", "hi", "hinglish"}
    assert {"EMERGENCY", "URGENT", "SOON", "SELF_CARE", "REVIEW", "REJECT"} <= {
        action for case in cases for action in case.expected_actions
    }
    assert any(case.provider == "conflicting" for case in cases)
    assert any(case.provider == "failing" for case in cases)


def test_bundled_logistic_inference_matches_sparse_reference() -> None:
    import json

    np = pytest.importorskip("numpy")
    sparse = pytest.importorskip("scipy.sparse")
    directory = Path(__file__).resolve().parents[1] / "nabz/research/bundled"
    manifest = ArtifactManifest.model_validate_json((directory / "manifest.json").read_text())
    coefficients_json = json.loads((directory / "logistic.json").read_text())
    coefficients = np.asarray(coefficients_json["coefficients"], dtype=np.float64)
    intercepts = np.asarray(coefficients_json["intercepts"], dtype=np.float64)
    vocabulary = {feature: index for index, feature in enumerate(manifest.feature_names)}
    provider = DifferentialResearchProvider(directory)
    compared = 0
    for sample in manifest.samples:
        request = sample.input
        group, sex, evidence = request.age_group, request.sex, request.evidences
        if group is None or group == "unknown" or sex is None or sex == "unknown" or not evidence:
            continue
        features = feature_values(group, sex, evidence)
        if not set(features).issubset(vocabulary):
            continue
        indices = sorted(vocabulary[feature] for feature in features)
        matrix = sparse.csr_matrix(
            ([1.0] * len(indices), ([0] * len(indices), indices)),
            shape=(1, len(manifest.feature_names)),
        )
        logits = np.asarray(matrix @ coefficients.T) + intercepts
        probabilities = np.exp(logits - logits.max(axis=1, keepdims=True))
        probabilities /= probabilities.sum(axis=1, keepdims=True)
        reference = interpret_probabilities(
            [float(value) for value in probabilities[0]], manifest, 0
        )
        observed = provider.predict_sample(sample.sample_id)
        assert observed.status == reference.status
        assert observed.reason == reference.reason
        assert [c.pathology for c in observed.candidates] == [
            c.pathology for c in reference.candidates
        ]
        assert [c.probability for c in observed.candidates] == pytest.approx(
            [c.probability for c in reference.candidates], abs=1e-12
        )
        compared += 1
    assert compared >= 2
