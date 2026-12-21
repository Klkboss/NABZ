import ast
import csv
import hashlib
import io
import json
import random
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Literal
from zipfile import ZipFile

from nabz.research.download import checked_file, release_files
from nabz.triage.ontology import AgeGroup

SPLITS = ("train", "validate", "test")
COLUMNS = {"AGE", "SEX", "PATHOLOGY", "EVIDENCES", "INITIAL_EVIDENCE", "DIFFERENTIAL_DIAGNOSIS"}
Sex = Literal["M", "F", "unknown"]


@dataclass(frozen=True)
class Patient:
    age_group: AgeGroup
    sex: Sex
    evidence: tuple[str, ...]
    pathology: str
    row_number: int


@dataclass(frozen=True)
class Split:
    name: str
    total: int
    counts: dict[str, int]
    patients: list[Patient]
    missing_labels: int


def age_group(value: str) -> AgeGroup:
    if not value.strip():
        return "unknown"
    age = int(value)
    if not 0 <= age <= 120:
        return "unknown"
    if age < 18:
        return "child"
    return "adult_18_64" if age < 65 else "older_adult"


def feature_values(
    group: AgeGroup, sex: str, evidence: tuple[str, ...] | list[str]
) -> dict[str, float]:
    # Only observable inputs are accepted here. The simulated ground truth, initial
    # evidence selection, generated differential and condition metadata are excluded.
    result = {
        f"age={group}": 1.0,
        f"sex={sex if sex in ('M', 'F') else 'unknown'}": 1.0,
    }
    if not evidence:
        result["evidence_missing"] = 1.0
    result.update({f"evidence={token}": 1.0 for token in evidence})
    return result


def patient_features(patient: Patient) -> dict[str, float]:
    return feature_values(patient.age_group, patient.sex, patient.evidence)


def signature(patient: Patient) -> tuple[str, ...]:
    return tuple(sorted(patient_features(patient)))


def valid_evidence_tokens(evidences: dict[str, object]) -> set[str]:
    tokens: set[str] = set()
    for code, value in evidences.items():
        if not isinstance(value, dict):
            raise ValueError("Invalid evidence metadata")
        if value["data_type"] == "B":
            tokens.add(code)
        elif value["data_type"] in ("C", "M"):
            tokens.update(f"{code}_@_{option}" for option in value["possible-values"])
        else:
            raise ValueError("Unknown evidence type")
    return tokens


def parse_patient(row: dict[str, str], row_number: int, allowed: set[str]) -> Patient:
    encoded = row["EVIDENCES"]
    evidence = ast.literal_eval(encoded) if encoded.strip() else []
    if not isinstance(evidence, list) or any(
        not isinstance(token, str) or token not in allowed for token in evidence
    ):
        raise ValueError(f"Malformed or unknown evidence at source row {row_number}")
    sex: Sex = "M" if row["SEX"] == "M" else "F" if row["SEX"] == "F" else "unknown"
    return Patient(
        age_group(row["AGE"]),
        sex,
        tuple(sorted(set(evidence))),
        row["PATHOLOGY"],
        row_number,
    )


def read_split(
    directory: Path, name: str, limit: int, seed: int, allowed: set[str], labels: set[str]
) -> Split:
    """Stream the whole official split, count records and reservoir-sample rows.

    A first example per pathology is retained only when uniform sampling misses a class.
    No row is ever assigned to another official split.
    """
    rng = random.Random(seed)
    reservoir: list[tuple[int, dict[str, str]]] = []
    first: dict[str, tuple[int, dict[str, str]]] = {}
    counts: Counter[str] = Counter()
    total = missing = 0
    with ZipFile(directory / f"release_{name}_patients.zip") as archive:
        # The pinned English v2 archives contain one extensionless CSV member.
        csv_names = [
            item
            for item in archive.namelist()
            if item in {f"release_{name}_patients", f"release_{name}_patients.csv"}
        ]
        if len(csv_names) != 1:
            raise ValueError(f"Expected one CSV in {name} archive")
        with io.TextIOWrapper(
            archive.open(csv_names[0]), encoding="utf-8-sig", newline=""
        ) as stream:
            reader = csv.DictReader(stream)
            if set(reader.fieldnames or []) != COLUMNS:
                raise ValueError(f"Unexpected schema in official {name} split")
            for row in reader:
                total += 1
                target = row["PATHOLOGY"]
                if not target:
                    missing += 1
                    continue
                if target not in labels:
                    raise ValueError(f"Unknown pathology at {name}:{total}")
                counts[target] += 1
                # Exclude the differential and initial-evidence columns even from the sample.
                example = (
                    total,
                    {key: row[key] for key in ("AGE", "SEX", "EVIDENCES", "PATHOLOGY")},
                )
                first.setdefault(target, example)
                if limit == 0 or len(reservoir) < limit:
                    reservoir.append(example)
                else:
                    position = rng.randrange(total - missing)
                    if position < limit:
                        reservoir[position] = example
    sampled_labels = {row["PATHOLOGY"] for _, row in reservoir}
    reservoir.extend(first[label] for label in sorted(first.keys() - sampled_labels))
    patients = [parse_patient(row, index, allowed) for index, row in sorted(reservoir)]
    return Split(name, total, dict(sorted(counts.items())), patients, missing)


def remove_overlap(patients: list[Patient], earlier: set[tuple[str, ...]]) -> list[Patient]:
    return [patient for patient in patients if signature(patient) not in earlier]


def verify_data(directory: Path) -> list[dict[str, object]]:
    result: list[dict[str, object]] = []
    for entry in release_files():
        path = directory / entry.name
        if not checked_file(path, entry):
            raise ValueError(f"Missing or unverified official file: {entry.name}")
        with path.open("rb") as stream:
            result.append(
                {
                    "name": entry.name,
                    "bytes": entry.bytes,
                    "publisher_md5": entry.md5,
                    "sha256": hashlib.file_digest(stream, "sha256").hexdigest(),
                }
            )
    return result


def metadata(directory: Path) -> tuple[dict[str, object], dict[str, object]]:
    conditions = json.loads((directory / "release_conditions.json").read_text(encoding="utf-8"))
    evidences = json.loads((directory / "release_evidences.json").read_text(encoding="utf-8"))
    if len(conditions) != 49 or len(evidences) != 223:
        raise ValueError("Unexpected official metadata counts")
    return conditions, evidences
