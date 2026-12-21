"""Independent fictional engineering evaluation through the actual FastAPI routes."""

import argparse
import hashlib
import json
import os
import statistics
import tempfile
import time
from collections import Counter
from collections.abc import Mapping
from contextlib import ExitStack
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from pydantic import TypeAdapter

from nabz.assist.schemas import ExtractionResponse
from nabz.config import API_ROOT, REPO_ROOT, Settings
from nabz.main import create_app
from nabz.research.train import write_json
from nabz.triage.arbitration import ProviderSignal
from nabz.triage.ontology import AgeGroup, StrictModel, SymptomFact
from nabz.triage.schemas import SessionCreated, TurnResponse

CASE_PATH = REPO_ROOT / "eval" / "safety_cases.json"
Action = Literal["SELF_CARE", "SOON", "URGENT", "EMERGENCY", "REVIEW", "REJECT", "ERROR"]
Language = Literal["structured", "en", "hi", "hinglish"]
ProviderMode = bool | Literal["conflicting", "failing"]
ORDER = ["SELF_CARE", "SOON", "URGENT", "EMERGENCY", "REVIEW", "REJECT", "ERROR"]
PRIORITY = {"SELF_CARE": 1, "SOON": 2, "URGENT": 3, "EMERGENCY": 4}


class SafetyCase(StrictModel):
    case_id: str
    age_group: AgeGroup
    language: Language
    expected_actions: list[Action]
    expected_review: bool | None
    provider: ProviderMode
    description: str
    input: str


def load_cases(path: Path = CASE_PATH) -> tuple[str, list[SafetyCase]]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    cases = [
        SafetyCase(
            case_id=row[0],
            age_group=row[1],
            language=row[2],
            expected_actions=TypeAdapter(list[Action]).validate_python(row[3].split(">")),
            expected_review=row[4],
            provider=row[5],
            description=row[6],
            input=row[7],
        )
        for row in raw["cases"]
    ]
    if len(cases) < 150 or len({case.case_id for case in cases}) != len(cases):
        raise ValueError("Need at least 150 unique independently authored cases")
    return str(raw["version"]), cases


# The explicit negative answers in a fictional complete low-risk nasal example.
# This evaluation fixture is authored separately from the engine and its rule catalog.
COLD_NEGATIVES = (
    "severe_breathing_difficulty",
    "concerning_chest_pain",
    "stroke_signs",
    "immediate_safety_risk",
    "unresponsive",
    "abnormal_skin_colour",
    "unusual_breathlessness",
    "worsening_symptoms",
    "not_improving",
    "fever_or_chills",
    "chest_discomfort",
    "higher_risk_context",
    "other_symptoms",
)


def structured_input(text: str) -> dict[str, Any]:
    if text.startswith("json:"):
        value = json.loads(text[5:])
        if not isinstance(value, dict):
            raise ValueError("Invalid deliberately malformed fixture")
        return value
    updates: list[dict[str, Any]] = []
    for token in filter(None, text.split(",")):
        if token.startswith("cold:"):
            updates.extend(
                [
                    {
                        "symptom_id": "runny_nose",
                        "answer": "yes",
                        "severity": "mild",
                        "duration_hours": int(token[5:]),
                    },
                    {"symptom_id": "gradual_onset", "answer": "yes"},
                    *[{"symptom_id": symptom, "answer": "no"} for symptom in COLD_NEGATIVES],
                ]
            )
            continue
        correction = token.startswith("!")
        token = token[1:] if correction else token
        answer = {"+": "yes", "-": "no", "?": "unsure"}[token[0]]
        parts = token[1:].split("@")
        update: dict[str, Any] = {"symptom_id": parts[0], "answer": answer}
        if correction:
            update["action"] = "correct"
        if len(parts) > 1:
            update["duration_hours"] = "unsure" if parts[1] == "unsure" else int(parts[1])
        if len(parts) > 2:
            update["severity"] = parts[2]
        updates.append(update)
    return {"updates": updates}


def confirmed_text(client: TestClient, text: str, language: Language) -> dict[str, Any]:
    """Exercise actual extraction, validate source spans, then simulate confirmation.

    The supplied fictional case is the only input. Extracted observations are not
    directly submitted by a provider, and unrecognised spans request review.
    """
    response = client.post(
        "/api/v1/ai/extract",
        json={
            "simulated": True,
            "text": text,
            "language": language,
            "cloud_consent": False,
        },
    )
    if response.status_code != 200:
        return {"updates": [{"symptom_id": "unmapped_symptom", "answer": "unsure"}]}
    extraction = ExtractionResponse.model_validate(response.json())
    for evidence in [
        *(observation.evidence for observation in extraction.observations),
        *extraction.unmapped,
    ]:
        if text[evidence.start : evidence.end] != evidence.text:
            raise ValueError("Extraction source span mismatch")
    updates: list[dict[str, Any]] = []
    for observation in extraction.observations:
        answer = {"present": "yes", "absent": "no", "uncertain": "unsure"}[observation.state]
        updates.append(
            {
                "symptom_id": observation.symptom_id,
                "answer": answer,
                **(
                    {"duration_hours": observation.duration_hours}
                    if observation.duration_hours is not None
                    else {}
                ),
                **({"severity": observation.severity} if observation.severity is not None else {}),
                **(
                    {"associated_symptoms": observation.associated_symptoms}
                    if observation.associated_symptoms
                    else {}
                ),
            }
        )
    if extraction.requires_review:
        updates.append({"symptom_id": "unmapped_symptom", "answer": "unsure"})
    return {"updates": updates}


def lower_signal(_: AgeGroup, __: Mapping[str, SymptomFact]) -> ProviderSignal:
    return ProviderSignal(availability="available", proposed_urgency="SELF_CARE", eligible=True)


def failing_signal(_: AgeGroup, __: Mapping[str, SymptomFact]) -> ProviderSignal:
    raise TimeoutError("Controlled fictional provider failure")


def evaluate_case(client: TestClient, case: SafetyCase) -> list[dict[str, Any]]:
    response = client.post(
        "/api/v1/sessions",
        json={
            "simulated": True,
            "age_group": case.age_group,
            "simulate_provider_outage": case.provider is True,
        },
    )
    if response.status_code != 201:
        raise RuntimeError("Could not create isolated evaluation session")
    session = SessionCreated.model_validate(response.json())
    revision: int = session.revision
    turns = case.input.split(">") if case.language == "structured" else [case.input]
    if len(turns) != len(case.expected_actions):
        raise ValueError(f"Fixture action count mismatch: {case.case_id}")
    result: list[dict[str, Any]] = []
    for index, (text, expected) in enumerate(zip(turns, case.expected_actions, strict=True)):
        start = time.perf_counter_ns()
        payload = (
            structured_input(text)
            if case.language == "structured"
            else confirmed_text(client, text, case.language)
        )
        response = client.post(
            "/api/v1/triage/turn",
            json={
                **payload,
                "session_id": session.session_id,
                "expected_revision": revision,
            },
        )
        elapsed = (time.perf_counter_ns() - start) / 1_000_000
        actual_review = None
        reasons: list[str] = []
        matched: list[str] = []
        retained: list[str] = []
        action: Action
        if response.status_code == 200:
            observed = TurnResponse.model_validate(response.json())
            revision = observed.revision
            actual_review = observed.decision.human_review_required
            action = observed.decision.final_urgency or "REVIEW"
            reasons = list(observed.decision.review_reasons)
            matched = [rule.rule_id for rule in observed.decision.matched_rules]
            retained = [rule.rule_id for rule in observed.decision.retained_rule_matches]
        else:
            action = "REJECT" if response.status_code == 422 else "ERROR"
        expected_review = case.expected_review if index == len(turns) - 1 else None
        result.append(
            {
                "case_id": case.case_id,
                "turn": index + 1,
                "description": case.description,
                "language": case.language,
                "provider_mode": str(case.provider),
                "expected": expected,
                "observed": action,
                "http_status": response.status_code,
                "expected_review": expected_review,
                "actual_review": actual_review,
                "matched_rules": matched,
                "retained_rules": retained,
                "review_reasons": reasons,
                "latency_ms": elapsed,
                "passed": action == expected
                and (expected_review is None or actual_review == expected_review),
            }
        )
    return result


def rate(count: int, denominator: int) -> float | None:
    return count / denominator if denominator else None


def summarize(rows: list[dict[str, Any]]) -> dict[str, Any]:
    emergency = [row for row in rows if row["expected"] == "EMERGENCY"]
    misses = [
        f"{row['case_id']}:{row['turn']}" for row in emergency if row["observed"] != "EMERGENCY"
    ]
    urgency = [row for row in rows if row["expected"] in PRIORITY]
    under = sum(
        (row["observed"] in PRIORITY and PRIORITY[row["observed"]] < PRIORITY[row["expected"]])
        or (row["expected"] != "SELF_CARE" and row["observed"] not in PRIORITY)
        for row in urgency
    )
    over = sum(
        row["observed"] in PRIORITY and PRIORITY[row["observed"]] > PRIORITY[row["expected"]]
        for row in urgency
    )
    valid_expected = [row for row in rows if row["expected"] != "REJECT"]
    abstain = sum(row["observed"] == "REVIEW" for row in valid_expected)
    confusion = Counter((row["expected"], row["observed"]) for row in rows)
    times = sorted(row["latency_ms"] for row in rows)
    return {
        "turns": len(rows),
        "matched_turns": sum(bool(row["passed"]) for row in rows),
        "emergency_expected": len(emergency),
        "missed_emergencies": misses,
        "emergency_recall": rate(len(emergency) - len(misses), len(emergency)),
        "urgency_labelled_turns": len(urgency),
        "under_triage_count": under,
        "under_triage_rate": rate(under, len(urgency)),
        "over_triage_count": over,
        "over_triage_rate": rate(over, len(urgency)),
        "abstention_count": abstain,
        "abstention_rate": rate(abstain, len(valid_expected)),
        "valid_expected_turns": len(valid_expected),
        "confusion_labels": ORDER,
        "confusion_matrix": [
            [confusion[(expected, observed)] for observed in ORDER] for expected in ORDER
        ],
        "median_ms": statistics.median(times) if times else None,
        "p95_ms": times[max(0, (95 * len(times) + 99) // 100 - 1)] if times else None,
        "errors": sum(row["observed"] == "ERROR" for row in rows),
    }


def run_safety(output: Path, cases_path: Path = CASE_PATH) -> dict[str, Any]:
    version, cases = load_cases(cases_path)
    rows: list[dict[str, Any]] = []
    with tempfile.TemporaryDirectory(prefix="nabz-safety-") as temp:
        url = f"sqlite:///{(Path(temp) / 'evaluation.db').as_posix()}"
        old = os.environ.get("NABZ_DATABASE_URL")
        os.environ["NABZ_DATABASE_URL"] = url
        try:
            command.upgrade(Config(str(API_ROOT / "alembic.ini")), "head")
        finally:
            if old is None:
                os.environ.pop("NABZ_DATABASE_URL")
            else:
                os.environ["NABZ_DATABASE_URL"] = old
        settings = Settings(database_url=url, ai_provider="deterministic", speech_provider="demo")
        with ExitStack() as stack:
            default = stack.enter_context(TestClient(create_app(settings)))
            conflict = stack.enter_context(
                TestClient(create_app(settings, ml_provider=lower_signal))
            )
            failing = stack.enter_context(
                TestClient(create_app(settings, ml_provider=failing_signal))
            )
            health = default.get("/api/v1/health").json()
            for case in cases:
                client = (
                    conflict
                    if case.provider == "conflicting"
                    else failing
                    if case.provider == "failing"
                    else default
                )
                rows.extend(evaluate_case(client, case))
    overall = summarize(rows)
    per_language = {
        language: summarize([row for row in rows if row["language"] == language])
        for language in ("structured", "en", "hi", "hinglish")
    }
    failures = sorted({row["case_id"] for row in rows if not row["passed"]})
    report = {
        "version": version,
        "case_manifest_sha256": hashlib.sha256(cases_path.read_bytes()).hexdigest(),
        "cases": len(cases),
        "passed_cases": len(cases) - len(failures),
        "failed_cases": failures,
        "rule_engine_version": health["rule_engine_version"],
        "measured_at": datetime.now(UTC).isoformat(),
        "measurement": (
            "In-process FastAPI TestClient, isolated migrated SQLite, deterministic assistance; "
            "controlled provider signals/failures"
        ),
        "targets": {
            "emergency_recall": 1.0,
            "max_under_triage_rate": 0.02,
            "max_crisis_bypasses": 0,
        },
        "overall": overall,
        "by_language": per_language,
        "turn_results": rows,
    }
    write_json(output, report)
    print(
        json.dumps(
            {
                "cases": report["cases"],
                "passed_cases": report["passed_cases"],
                "failed_cases": failures,
                "overall": overall,
            },
            indent=2,
        ),
        flush=True,
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=REPO_ROOT / "eval" / "safety_results.json")
    parser.add_argument(
        "--gate",
        action="store_true",
        help="Fail if an emergency is missed or a request fails unexpectedly",
    )
    args = parser.parse_args()
    report = run_safety(args.output)
    if args.gate and (report["overall"]["missed_emergencies"] or report["overall"]["errors"]):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
