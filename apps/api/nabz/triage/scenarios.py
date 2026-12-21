from pathlib import Path
from typing import Literal

from pydantic import Field, JsonValue, model_validator

from nabz.triage.arbitration import ReviewReason
from nabz.triage.conversation import ConversationState
from nabz.triage.ontology import StrictModel, Urgency
from nabz.triage.rules import DATA_DIR
from nabz.triage.schemas import SessionCreate

SCENARIOS_PATH = DATA_DIR / "scenarios.v1.json"


class ExpectedTurn(StrictModel):
    http_status: Literal[200, 422]
    final_urgency: Urgency | None = None
    human_review_required: bool | None = None
    conversation_state: ConversationState | None = None
    matched_rule_ids: list[str] = Field(default_factory=list)
    retained_rule_ids: list[str] = Field(default_factory=list)
    required_review_reasons: list[ReviewReason] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_success_label(self) -> "ExpectedTurn":
        if self.http_status == 200 and (
            self.human_review_required is None or self.conversation_state is None
        ):
            raise ValueError("A successful scenario turn requires an independent decision label")
        return self


class DemoTurn(StrictModel):
    # Raw JSON permits deliberately invalid inputs in an explicitly fictional fixture.
    # The actual turn API still accepts only the strict TurnRequest schema.
    request: dict[str, JsonValue]
    expected: ExpectedTurn


class DemoScenario(StrictModel):
    scenario_id: str
    simulated: Literal[True]
    description: str
    label_basis: str
    session: SessionCreate
    turns: list[DemoTurn] = Field(min_length=1)


class DemoDataset(StrictModel):
    dataset_version: str
    fictional_only: Literal[True]
    label_status: Literal["independently_specified_engineering_expectations_unreviewed"]
    scenarios: list[DemoScenario] = Field(min_length=1)

    @model_validator(mode="after")
    def check_ids(self) -> "DemoDataset":
        if len({case.scenario_id for case in self.scenarios}) != len(self.scenarios):
            raise ValueError("Duplicate fictional scenario ID")
        return self


def load_scenarios(path: Path = SCENARIOS_PATH) -> DemoDataset:
    return DemoDataset.model_validate_json(path.read_text(encoding="utf-8"))
