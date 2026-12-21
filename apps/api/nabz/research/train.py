"""Reproducible, bounded CPU benchmark of official DDXPlus pathology ranking."""

import argparse
import hashlib
import importlib
import json
import os
import platform
import statistics
import time
import warnings
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal, TypedDict

from nabz.config import API_ROOT, REPO_ROOT
from nabz.research.data import (
    SPLITS,
    Patient,
    metadata,
    patient_features,
    read_split,
    remove_overlap,
    signature,
    valid_evidence_tokens,
    verify_data,
)
from nabz.research.download import DATA_ROOT
from nabz.research.schemas import ArtifactManifest, ResearchInput, Sample

ARTIFACT_ROOT = API_ROOT / "data" / "research-v1"
EVAL_ROOT = REPO_ROOT / "eval"


class MetricValues(TypedDict):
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


def write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pending = path.with_suffix(path.suffix + ".tmp")
    pending.write_text(
        json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8"
    )
    pending.replace(path)


def sparse32(matrix: Any) -> Any:
    """Normalize sparse indices for scikit-learn tree estimators on recent SciPy."""
    np = importlib.import_module("numpy")
    scipy_sparse = importlib.import_module("scipy.sparse")
    result = scipy_sparse.csr_matrix(matrix, dtype=np.float32)
    if max(*result.shape, result.nnz) >= 2**31:
        raise ValueError("Sparse benchmark exceeds supported 32-bit index bounds")
    result.indices = result.indices.astype(np.int32, copy=False)
    result.indptr = result.indptr.astype(np.int32, copy=False)
    return result


def metrics(
    truth: list[str], probabilities: Any, labels: list[str], threshold: float, margin: float
) -> MetricValues:
    np = importlib.import_module("numpy")
    sk = importlib.import_module("sklearn.metrics")
    if probabilities.shape != (len(truth), len(labels)) or not np.isfinite(probabilities).all():
        raise ValueError("Invalid multiclass probabilities")
    if not np.allclose(probabilities.sum(axis=1), 1, atol=1e-5):
        raise ValueError("Probabilities do not sum to one")
    indices = np.argmax(probabilities, axis=1)
    predicted = np.array(labels)[indices]
    precision, recall, f1, _ = sk.precision_recall_fscore_support(
        truth, predicted, labels=labels, average="macro", zero_division=0
    )
    truth_indices = np.array([labels.index(label) for label in truth])
    one_hot = np.eye(len(labels))[truth_indices]
    confidence = np.max(probabilities, axis=1)
    correct = predicted == np.array(truth)
    sorted_prob = np.sort(probabilities, axis=1)
    accepted = (confidence >= threshold) & ((sorted_prob[:, -1] - sorted_prob[:, -2]) >= margin)
    ece = 0.0
    for index in range(10):
        lower, upper = index / 10, (index + 1) / 10
        mask = (confidence >= lower) & (
            (confidence <= upper) if index == 9 else (confidence < upper)
        )
        if mask.any():
            ece += float(mask.mean() * abs(correct[mask].mean() - confidence[mask].mean()))
    return {
        "records": len(truth),
        "accuracy": float(sk.accuracy_score(truth, predicted)),
        "precision_macro": float(precision),
        "recall_macro": float(recall),
        "f1_macro": float(f1),
        "top3_accuracy": float(sk.top_k_accuracy_score(truth, probabilities, k=3, labels=labels)),
        "top5_accuracy": float(sk.top_k_accuracy_score(truth, probabilities, k=5, labels=labels)),
        "log_loss": float(sk.log_loss(truth, probabilities, labels=labels)),
        "brier_multiclass": float(np.mean(np.sum((probabilities - one_hot) ** 2, axis=1))),
        "ece_10_bins": ece,
        "coverage": float(accepted.mean()),
        "accepted_accuracy": float(correct[accepted].mean()) if accepted.any() else None,
        "confusion_matrix": sk.confusion_matrix(truth, predicted, labels=labels).tolist(),
    }


def latency(model: Any, vectorizer: Any, patients: list[Patient]) -> dict[str, object]:
    sample = patients[: min(100, len(patients))]
    for patient in sample[:5]:
        model.predict_proba(sparse32(vectorizer.transform([patient_features(patient)])))
    times: list[float] = []
    for patient in sample:
        start = time.perf_counter_ns()
        model.predict_proba(sparse32(vectorizer.transform([patient_features(patient)])))
        times.append((time.perf_counter_ns() - start) / 1_000_000)
    ordered = sorted(times)
    return {
        "requests": len(times),
        "median_ms": statistics.median(times),
        "p95_ms": ordered[max(0, (95 * len(ordered) + 99) // 100 - 1)],
    }


def make_samples(
    patients: list[Patient], probabilities: Any, feature_names: list[str]
) -> list[Sample]:
    known = set(feature_names)
    supported = [
        i
        for i, patient in enumerate(patients)
        if patient.age_group != "unknown"
        and patient.sex in ("M", "F")
        and patient.evidence
        and set(patient_features(patient)).issubset(known)
    ]
    if not supported:
        raise ValueError("No supported held-out research samples")
    low = min(supported, key=lambda index: float(max(probabilities[index])))
    samples: list[Sample] = []
    for index, key, description in [
        (supported[0], "held-out", "Held-out synthetic DDXPlus evidence"),
        (low, "low-confidence", "Lowest maximum probability among supported held-out examples"),
    ]:
        patient = patients[index]
        samples.append(
            Sample(
                sample_id=key,
                description=description,
                input=ResearchInput(
                    simulated=True,
                    age_group=patient.age_group,
                    sex=patient.sex,
                    evidences=list(patient.evidence),
                ),
            )
        )
    samples.extend(
        [
            Sample(
                sample_id="missing",
                description="Missing required features",
                input=ResearchInput(
                    simulated=True,
                ),
            ),
            Sample(
                sample_id="unsupported",
                description="Unknown synthetic evidence identifier",
                input=ResearchInput(
                    simulated=True,
                    age_group="adult_18_64",
                    sex="F",
                    evidences=["UNSUPPORTED_RESEARCH_EVIDENCE"],
                ),
            ),
        ]
    )
    return samples


def plot_reports(models: list[dict[str, Any]], labels: list[str], output: Path) -> None:
    mpl = importlib.import_module("matplotlib")
    mpl.use("Agg")
    plt = importlib.import_module("matplotlib.pyplot")
    np = importlib.import_module("numpy")
    names = [model["name"] for model in models]
    positions = np.arange(len(names))
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.5), layout="constrained")
    for offset, key, label, color in [
        (-0.25, "accuracy", "Accuracy", "#11766c"),
        (0, "f1_macro", "Macro F1", "#396a96"),
        (0.25, "top3_accuracy", "Top-3 accuracy", "#bf8546"),
    ]:
        values = [m["test"][key] for m in models]
        bars = axes[0].bar(
            positions + offset,
            values,
            width=0.24,
            label=label,
            color=color,
        )
        axes[0].bar_label(bars, labels=[f"{value:.3f}" for value in values], fontsize=7, padding=3)
    axes[0].set_xticks(positions, names, rotation=15, ha="right")
    axes[0].set_ylim(0, 1.12)
    axes[0].set_ylabel("Held-out fraction")
    axes[0].legend(loc="upper center", bbox_to_anchor=(0.5, -0.20), ncols=3, fontsize=8)
    axes[0].set_title("Pathology ranking")
    latencies = [m["latency"]["median_ms"] for m in models]
    bars = axes[1].bar(names, latencies, color="#11766c")
    axes[1].bar_label(bars, labels=[f"{value:.2f} ms" for value in latencies], padding=3)
    axes[1].set_ylim(0, max(latencies) * 1.13)
    axes[1].set_ylabel("Median single-record inference (ms)")
    axes[1].tick_params(axis="x", rotation=15)
    axes[1].set_title("CPU inference including encoding")
    fig.suptitle("DDXPlus synthetic research benchmark • actual held-out measurements")
    fig.savefig(output / "model_comparison.png", dpi=150)
    plt.close(fig)
    fig, axes = plt.subplots(1, 2, figsize=(14, 6), layout="constrained")
    for ax, key, label in zip(
        axes,
        ["ece_10_bins", "brier_multiclass"],
        ["ECE (10 bins)", "Multiclass Brier score"],
        strict=True,
    ):
        ax.bar(names, [m["test"][key] for m in models], color="#396a96")
        ax.set_title(label)
        ax.tick_params(axis="x", rotation=15)
    fig.suptitle("Uncalibrated synthetic pathology probabilities • lower is better")
    fig.savefig(output / "calibration_comparison.png", dpi=150)
    plt.close(fig)
    matrix = models[-1]["test"]["confusion_matrix"]
    fig, ax = plt.subplots(figsize=(15, 13), layout="constrained")
    counts = np.array(matrix)
    fractions = counts / np.maximum(counts.sum(axis=1, keepdims=True), 1)
    image = ax.imshow(fractions, cmap="Blues", vmin=0, vmax=1, aspect="auto")
    ax.set_xticks(range(len(labels)), labels, rotation=90, fontsize=7)
    ax.set_yticks(range(len(labels)), labels, fontsize=7)
    ax.set_xlabel("Predicted pathology")
    ax.set_ylabel("Synthetic ground truth")
    ax.set_title("LightGBM held-out confusion matrix • row-normalized")
    fig.colorbar(image, ax=ax, label="Fraction of ground-truth class")
    fig.savefig(output / "lightgbm_confusion.png", dpi=150)
    plt.close(fig)


def run(args: argparse.Namespace) -> None:
    np = importlib.import_module("numpy")
    sk = importlib.import_module("sklearn")
    feature_module = importlib.import_module("sklearn.feature_extraction")
    linear = importlib.import_module("sklearn.linear_model")
    ensemble = importlib.import_module("sklearn.ensemble")
    lgb = importlib.import_module("lightgbm")
    joblib = importlib.import_module("joblib")
    scipy = importlib.import_module("scipy")
    threads = importlib.import_module("threadpoolctl")
    checksums = verify_data(args.directory)
    conditions, evidences = metadata(args.directory)
    labels = set(conditions)
    allowed = valid_evidence_tokens(evidences)
    splits = {}
    for index, (name, limit) in enumerate(
        zip(SPLITS, (args.train_limit, args.validation_limit, args.test_limit), strict=True)
    ):
        split = read_split(args.directory, name, limit, args.seed + index, allowed, labels)
        splits[name] = split
        print(f"{name}: {split.total:,} official rows; {len(split.patients):,} sampled", flush=True)

    training = splits["train"].patients
    train_signature = {signature(patient) for patient in training}
    validation = remove_overlap(splits["validate"].patients, train_signature)
    seen = train_signature | {signature(patient) for patient in validation}
    test = remove_overlap(splits["test"].patients, seen)
    used = {"train": training, "validate": validation, "test": test}
    if {patient.pathology for patient in training} != labels or not validation or not test:
        raise ValueError("Insufficient class coverage or empty split")
    profile = {
        "dataset_version": "10.6084/m9.figshare.22687585.v2",
        "verified_files": checksums,
        "pathologies": sorted(labels),
        "evidences": [
            {
                "code": code,
                "type": value["data_type"],
                "antecedent": value["is_antecedent"],
                "question": value["question_en"],
            }
            for code, value in sorted(evidences.items())
            if isinstance(value, dict)
        ],
        "splits": {
            name: {
                "official_records": splits[name].total,
                "official_pathology_counts": splits[name].counts,
                "sampled": len(splits[name].patients),
                "used": len(used[name]),
                "excluded_cross_split_feature_duplicates": len(splits[name].patients)
                - len(used[name]),
                "missing_labels": splits[name].missing_labels,
                "missing_age": sum(p.age_group == "unknown" for p in used[name]),
                "missing_sex": sum(p.sex == "unknown" for p in used[name]),
                "missing_evidence": sum(not p.evidence for p in used[name]),
                "used_class_counts": dict(sorted(Counter(p.pathology for p in used[name]).items())),
            }
            for name in SPLITS
        },
        "official_total_records": sum(split.total for split in splits.values()),
    }
    write_json(args.output / "dataset_profile.json", profile)

    vectorizer = feature_module.DictVectorizer(sparse=True, dtype=np.float32)
    x_train = sparse32(
        vectorizer.fit_transform([patient_features(patient) for patient in training])
    )
    x_val = sparse32(vectorizer.transform([patient_features(patient) for patient in validation]))
    x_test = sparse32(vectorizer.transform([patient_features(patient) for patient in test]))
    train_truth = [patient.pathology for patient in training]
    val_truth = [patient.pathology for patient in validation]
    test_truth = [patient.pathology for patient in test]
    feature_names = vectorizer.get_feature_names_out().tolist()
    args.artifacts.mkdir(parents=True, exist_ok=True)
    configs = [
        (
            "Logistic Regression",
            "logistic",
            linear.LogisticRegression(
                C=args.logistic_c,
                max_iter=args.logistic_iterations,
                solver="lbfgs",
                random_state=args.seed,
            ),
        ),
        (
            "Random Forest",
            "forest",
            ensemble.RandomForestClassifier(
                n_estimators=args.forest_trees,
                max_depth=args.forest_depth,
                min_samples_leaf=3,
                random_state=args.seed,
                n_jobs=args.threads,
            ),
        ),
        (
            "LightGBM",
            "lightgbm",
            lgb.LGBMClassifier(
                n_estimators=args.lightgbm_trees,
                num_leaves=args.lightgbm_leaves,
                learning_rate=args.lightgbm_learning_rate,
                max_delta_step=args.lightgbm_max_delta_step,
                reg_lambda=args.lightgbm_l2,
                max_depth=10,
                verbosity=-1,
                deterministic=True,
                force_col_wise=True,
                random_state=args.seed,
                n_jobs=args.threads,
            ),
        ),
    ]
    models: list[dict[str, Any]] = []
    model_labels: list[str] = []
    native: list[
        tuple[float, Literal["Logistic Regression", "LightGBM"], Path, Any, list[str]]
    ] = []
    for name, key, estimator in configs:
        print(f"Training {name} on {x_train.shape} sparse feature matrix", flush=True)
        with (
            threads.threadpool_limits(limits=args.threads),
            warnings.catch_warnings(record=True) as notices,
        ):
            start = time.perf_counter()
            estimator.fit(x_train, train_truth)
            training_seconds = time.perf_counter() - start
            model_labels = [str(label) for label in estimator.classes_]
            val_prob = estimator.predict_proba(x_val)
            test_prob = estimator.predict_proba(x_test)
            validation_metrics = metrics(
                val_truth, val_prob, model_labels, args.confidence, args.margin
            )
            test_metrics = metrics(
                test_truth, test_prob, model_labels, args.confidence, args.margin
            )
            measurement = latency(estimator, vectorizer, test)
        if key == "lightgbm":
            path = args.artifacts / "lightgbm.txt"
            estimator.booster_.save_model(str(path))
        elif key == "logistic":
            path = args.artifacts / "logistic.json"
            write_json(
                path,
                {
                    "coefficients": estimator.coef_.tolist(),
                    "intercepts": estimator.intercept_.tolist(),
                },
            )
        else:
            path = args.artifacts / f"{key}.joblib"
            joblib.dump(estimator, path, compress=3)
        if key in {"logistic", "lightgbm"}:
            native_name: Literal["Logistic Regression", "LightGBM"] = (
                "Logistic Regression" if key == "logistic" else "LightGBM"
            )
            native.append(
                (validation_metrics["f1_macro"], native_name, path, test_prob, model_labels)
            )
        models.append(
            {
                "name": name,
                "artifact_bytes": path.stat().st_size,
                "fit_seconds": training_seconds,
                "latency": measurement,
                "validation": validation_metrics,
                "test": test_metrics,
                "warnings": sorted({str(notice.message) for notice in notices}),
            }
        )
        print(
            f"{name}: test accuracy={test_metrics['accuracy']:.4f}, "
            f"macro F1={test_metrics['f1_macro']:.4f}",
            flush=True,
        )

    # The native logistic and LightGBM representations are safe to load without
    # unpickling. Select between them using validation macro F1 alone.
    _, selected_name, selected_path, selected_prob, selected_labels = max(
        native, key=lambda item: item[0]
    )
    with selected_path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    manifest = ArtifactManifest(
        dataset_version="10.6084/m9.figshare.22687585.v2",
        model_name=selected_name,
        model_sha256=digest,
        feature_names=feature_names,
        labels=selected_labels,
        confidence_threshold=args.confidence,
        margin_threshold=args.margin,
        samples=make_samples(test, selected_prob, feature_names),
    )
    write_json(args.artifacts / "manifest.json", manifest.model_dump())
    print(f"Research provider selected by validation macro F1: {selected_name}", flush=True)
    report = {
        "status": "measured",
        "dataset_version": "10.6084/m9.figshare.22687585.v2",
        "profile": profile["splits"],
        "official_total_records": profile["official_total_records"],
        "feature_count": len(feature_names),
        "labels": model_labels,
        "seed": args.seed,
        "threads": args.threads,
        "sample_limits": {
            "train": args.train_limit,
            "validate": args.validation_limit,
            "test": args.test_limit,
        },
        "benchmark_scope": "bounded official-split synthetic pathology classification",
        "provider_model": selected_name,
        "confidence_threshold": args.confidence,
        "margin_threshold": args.margin,
        "hyperparameters": {
            "logistic_c": args.logistic_c,
            "logistic_iterations": args.logistic_iterations,
            "forest_trees": args.forest_trees,
            "forest_depth": args.forest_depth,
            "lightgbm_trees": args.lightgbm_trees,
            "lightgbm_leaves": args.lightgbm_leaves,
            "lightgbm_learning_rate": args.lightgbm_learning_rate,
            "lightgbm_max_delta_step": args.lightgbm_max_delta_step,
            "lightgbm_l2": args.lightgbm_l2,
        },
        "conditions": {
            "platform": platform.platform(),
            "processor": platform.processor(),
            "logical_cpus": os.cpu_count(),
            "python": platform.python_version(),
            "scikit_learn": sk.__version__,
            "lightgbm": lgb.__version__,
            "numpy": np.__version__,
            "scipy": scipy.__version__,
            "measured_at": datetime.now(UTC).isoformat(),
            "latency_protocol": (
                "5 warm-ups, up to 100 sequential individual held-out rows "
                "including encoding, no HTTP"
            ),
        },
        "models": models,
    }
    write_json(args.output / "model_results.json", report)
    plot_reports(models, model_labels, args.output)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, default=DATA_ROOT)
    parser.add_argument("--output", type=Path, default=EVAL_ROOT)
    parser.add_argument("--artifacts", type=Path, default=ARTIFACT_ROOT)
    parser.add_argument("--seed", type=int, default=2026)
    parser.add_argument("--threads", type=int, default=2, choices=range(1, 5))
    parser.add_argument("--train-limit", type=int, default=30000)
    parser.add_argument("--validation-limit", type=int, default=6000)
    parser.add_argument("--test-limit", type=int, default=6000)
    parser.add_argument("--logistic-c", type=float, default=1.0)
    parser.add_argument("--logistic-iterations", type=int, default=120)
    parser.add_argument("--forest-trees", type=int, default=64)
    parser.add_argument("--forest-depth", type=int, default=18)
    parser.add_argument("--lightgbm-trees", type=int, default=90)
    parser.add_argument("--lightgbm-leaves", type=int, default=31)
    parser.add_argument("--lightgbm-learning-rate", type=float, default=0.10)
    parser.add_argument("--lightgbm-max-delta-step", type=float, default=1.0)
    parser.add_argument("--lightgbm-l2", type=float, default=1.0)
    parser.add_argument("--confidence", type=float, default=0.60)
    parser.add_argument("--margin", type=float, default=0.10)
    args = parser.parse_args()
    if min(args.train_limit, args.validation_limit, args.test_limit) < 0:
        parser.error("Limits must be nonnegative (0 selects the entire respective official split)")
    if not 0 < args.confidence < 1 or not 0 < args.margin < 1:
        parser.error("Probability thresholds must be strictly between 0 and 1")
    run(args)


if __name__ == "__main__":
    main()
