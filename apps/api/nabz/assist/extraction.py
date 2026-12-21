from typing import Literal

from nabz.assist.fallback import INJECTION, details, evidence, extract
from nabz.assist.providers import (
    ExtractionProvider,
    GeminiProvider,
    OllamaProvider,
    ProviderFailure,
    ProviderHttp,
)
from nabz.assist.schemas import (
    ExtractionResponse,
    ExtractRequest,
    Failure,
    MissingInformation,
    Observation,
)
from nabz.config import Settings


def extract_assistance(
    request: ExtractRequest, settings: Settings, http: ProviderHttp
) -> ExtractionResponse:
    facts, unmapped, review = extract(request.text)
    selected = settings.ai_provider
    mode: Literal["deterministic", "live", "fallback"] = "deterministic"
    failure: Failure | None = None
    if selected != "deterministic":
        provider: ExtractionProvider = (
            GeminiProvider(settings, http)
            if selected == "gemini"
            else OllamaProvider(settings, http)
        )
        try:
            if INJECTION.search(request.text):
                raise ProviderFailure("unsafe_input")
            candidates = provider.candidates(request)
            additions: list[Observation] = []
            for candidate in candidates.facts:
                start = request.text.find(candidate.quote)
                if start < 0 or request.text.find(candidate.quote, start + 1) >= 0:
                    raise ProviderFailure("invalid_output")
                span = evidence(request.text, start, start + len(candidate.quote))
                overlapping = [
                    fact
                    for fact in facts
                    if fact.evidence.start < span.end and span.start < fact.evidence.end
                ]
                if overlapping:
                    corroborated = next(
                        (
                            fact
                            for fact in overlapping
                            if fact.symptom_id == candidate.symptom_id
                            and fact.state == candidate.state
                        ),
                        None,
                    )
                    if corroborated is None:
                        raise ProviderFailure("invalid_output")
                    # Provider details cannot overwrite independently grounded facts.
                    if (
                        (
                            candidate.duration_hours is not None
                            and candidate.duration_hours != corroborated.duration_hours
                        )
                        or (
                            candidate.severity is not None
                            and candidate.severity != corroborated.severity
                        )
                        or not set(candidate.associated_symptoms).issubset(
                            corroborated.associated_symptoms
                        )
                    ):
                        raise ProviderFailure("invalid_output")
                    continue
                # A paraphrase that the independent lexicon cannot corroborate is only a
                # question for the user, with no inferred polarity or symptom details.
                addition = Observation(
                    symptom_id=candidate.symptom_id,
                    state="uncertain",
                    evidence=span,
                    origin=selected,
                )
                duration, severity, _ = details(candidate.quote)
                if (
                    (candidate.duration_hours is not None and candidate.duration_hours != duration)
                    or (candidate.severity is not None and candidate.severity != severity)
                    or candidate.associated_symptoms
                ):
                    raise ProviderFailure("invalid_output")
                if addition not in additions:
                    additions.append(addition)
            if len(facts) + len(additions) > 16:
                raise ProviderFailure("invalid_output")
            facts.extend(additions)
            review = review or bool(additions)
            mode = "live"
        except (ProviderFailure, ValueError) as error:
            failure = error.reason if isinstance(error, ProviderFailure) else "invalid_output"
            mode = "fallback"
            review = True

    missing: list[MissingInformation] = []
    for fact in facts:
        fields: list[Literal["presence", "duration", "severity", "associated_symptoms"]] = []
        if fact.state == "uncertain":
            fields.append("presence")
        elif fact.state == "present":
            if fact.duration_hours is None:
                fields.append("duration")
            if fact.severity is None:
                fields.append("severity")
            if not fact.associated_symptoms:
                fields.append("associated_symptoms")
        if fields:
            missing.append(MissingInformation(symptom_id=fact.symptom_id, fields=fields))
    return ExtractionResponse(
        provider=selected,
        mode=mode,
        failure=failure,
        observations=facts,
        unmapped=unmapped,
        missing_information=missing,
        requires_review=review,
    )
