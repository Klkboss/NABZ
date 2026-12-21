from pathlib import Path

from pydantic import TypeAdapter

from nabz.triage.ontology import QUESTIONS, StrictModel


class Catalog(StrictModel):
    aliases: dict[str, list[str]]
    templates: dict[str, dict[str, str]]


CATALOG = TypeAdapter(Catalog).validate_json(
    Path(__file__).with_name("catalog.v1.json").read_text(encoding="utf-8")
)
if set(CATALOG.aliases) != set(QUESTIONS) or any(
    CATALOG.templates[f"{code}:answer"]["en"] != prompt for code, prompt in QUESTIONS.items()
):
    raise RuntimeError("Assistance catalog does not match the triage ontology")
