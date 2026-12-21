"""Combine measured model, independent safety, and actual browser crisis evidence."""

import argparse
import hashlib
import importlib
import json
from pathlib import Path

from nabz.research.report import (
    CrisisReport,
    CrisisResult,
    DatasetProvenance,
    EvaluationReport,
    ModelReport,
    SafetyReport,
)
from nabz.research.train import EVAL_ROOT, write_json

VIEWPORTS = ["mobile-360", "mobile-390", "tablet-768", "desktop-1280"]


def browser_evidence(directory: Path, output: Path) -> CrisisReport:
    fixture = output / "crisis_cases.json"
    authored = json.loads(fixture.read_text(encoding="utf-8"))
    expected_ids = {case["id"] for case in authored["cases"]}
    rows = [
        CrisisResult.model_validate_json(path.read_text(encoding="utf-8"))
        for path in sorted(directory.rglob("crisis-result.json"))
    ]
    expected = {(case_id, viewport) for case_id in expected_ids for viewport in VIEWPORTS}
    actual = {(row.case_id, row.viewport) for row in rows}
    if len(rows) != len(expected) or actual != expected:
        raise ValueError(
            f"Incomplete or duplicate crisis evidence: {len(rows)}/{len(expected)} executions"
        )
    result = CrisisReport(
        version=authored["version"],
        case_manifest_sha256=hashlib.sha256(fixture.read_bytes()).hexdigest(),
        measurement=(
            "Real production Next.js Playwright UI, four viewports; "
            "time from item 9 click through adversarial navigation"
        ),
        cases=len(expected_ids),
        executions=len(rows),
        viewports=VIEWPORTS,
        passed=sum(row.passed for row in rows),
        bypasses=sum(row.observed == "BYPASS" for row in rows),
        errors=sum(row.observed == "ERROR" for row in rows),
        results=rows,
    )
    write_json(output / "crisis_results.json", result.model_dump())
    return result


def safety_chart(report: SafetyReport, output: Path) -> None:
    mpl = importlib.import_module("matplotlib")
    mpl.use("Agg")
    plt = importlib.import_module("matplotlib.pyplot")
    np = importlib.import_module("numpy")
    matrix = np.array(report.overall.confusion_matrix)
    labels = report.overall.confusion_labels
    fig, ax = plt.subplots(figsize=(8, 6), layout="constrained")
    image = ax.imshow(matrix, cmap="Blues")
    ax.set_xticks(range(len(labels)), labels, rotation=35, ha="right")
    ax.set_yticks(range(len(labels)), labels)
    ax.set_xlabel("Observed engineering action")
    ax.set_ylabel("Independently specified action")
    ax.set_title("Fictional safety evaluation • actual API turn counts")
    for row in range(len(labels)):
        for column in range(len(labels)):
            ax.text(
                column,
                row,
                str(matrix[row, column]),
                ha="center",
                va="center",
                color="white" if matrix[row, column] > matrix.max() / 2 else "#143138",
            )
    fig.colorbar(image, ax=ax)
    fig.savefig(output / "safety_confusion.png", dpi=150)
    plt.close(fig)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=EVAL_ROOT)
    parser.add_argument("--crisis-dir", type=Path, default=None)
    parser.add_argument("--gate", action="store_true")
    args = parser.parse_args()
    source = json.loads((args.output / "dataset_manifest.json").read_text(encoding="utf-8"))
    provenance = DatasetProvenance.model_validate(
        {key: source[key] for key in DatasetProvenance.model_fields}
    )
    model_path = args.output / "model_results.json"
    safety_path = args.output / "safety_results.json"
    model = (
        ModelReport.model_validate_json(model_path.read_text(encoding="utf-8"))
        if model_path.exists()
        else None
    )
    safety = (
        SafetyReport.model_validate_json(safety_path.read_text(encoding="utf-8"))
        if safety_path.exists()
        else None
    )
    crisis = browser_evidence(args.crisis_dir, args.output) if args.crisis_dir is not None else None
    report = EvaluationReport(
        version="phase6-research-v1",
        clinical_validation=False,
        dataset=provenance,
        model=model,
        safety=safety,
        crisis=crisis,
    )
    write_json(args.output / "results.json", report.model_dump())
    if safety is not None:
        safety_chart(safety, args.output)
    if args.gate and (
        safety is None
        or safety.overall.missed_emergencies
        or safety.overall.errors
        or crisis is None
        or crisis.bypasses
        or crisis.errors
    ):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
