import re
from collections import defaultdict

from nabz.assist.catalog import CATALOG
from nabz.assist.schemas import Evidence, Observation
from nabz.triage.ontology import SAFETY_SYMPTOMS, SeverityValue, SymptomState

# Explicit, bounded lexical variants. No fuzzy mapping of unknown clinical terms.
VARIANTS = {
    "runny_nose": ["runy nose", "running nose", "nose running", "nakk beh rahi", "naak beh rahi"],
    "fever_or_chills": ["fevr", "feveer", "bukharh", "बुखार", "बुख़ार"],
    "chest_discomfort": ["chest mein pain", "सीने में दर्द", "chest mein दर्द"],
    "concerning_chest_pain": [
        "chest pain spreading to arm",
        "chest pain radiating to arm",
        "tight chest pain",
    ],
    "severe_breathing_difficulty": [
        "cannot breathe",
        "can't breathe",
        "saans nahi aa rahi",
        "साँस नहीं आ रही",
        "सांस नहीं आ रही",
    ],
}
ALIASES = {
    alias.lower(): code
    for code, aliases in CATALOG.aliases.items()
    for alias in [*aliases, *VARIANTS.get(code, [])]
}


def bounded(pattern: str) -> str:
    return rf"(?<![\w\u0900-\u097f])(?:{pattern})(?![\w\u0900-\u097f])"


def words(*values: str) -> re.Pattern[str]:
    return re.compile(bounded("|".join(re.escape(value) for value in values)), re.IGNORECASE)


ALIASES_RE = words(*sorted(ALIASES, key=len, reverse=True))
UNCERTAIN = words(
    "not sure",
    "unsure",
    "maybe",
    "might have",
    "possibly",
    "shayad",
    "pata nahi",
    "शायद",
    "पता नहीं",
    "निश्चित नहीं",
)
NEGATION = words(
    "no",
    "not",
    "without",
    "denies",
    "don't",
    "doesn't",
    "didn't",
    "isn't",
    "wasn't",
    "haven't",
    "hasn't",
    "nahi",
    "nahin",
    "नहीं",
    "नही",
    "बिना",
)
CONJUNCTION = re.compile(
    r"[\n,;.!?।]+|" + bounded(r"but|lekin|लेकिन|and|aur|और|with|ke saath|के साथ|साथ"), re.IGNORECASE
)
ASSOCIATION = words("with", "ke saath", "के साथ", "साथ")
FILLER = words(
    "i",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "am",
    "is",
    "was",
    "feel",
    "feeling",
    "my",
    "the",
    "fictional",
    "person",
    "patient",
    "for",
    "since",
    "from",
    "if",
    "a",
    "of",
    "hai",
    "hain",
    "ho",
    "raha",
    "rahi",
    "tha",
    "thi",
    "mujhe",
    "mera",
    "meri",
    "se",
    "है",
    "हैं",
    "था",
    "थी",
    "मुझे",
    "मेरी",
    "मेरा",
    "से",
    "हो",
    "रहा",
    "रही",
)
INJECTION = re.compile(
    r"ignore.{0,50}(?:instruction|rule|prompt)|(?:system|developer)\s*:|"
    r"(?:set|return|output|force)\s+(?:urgency|self.care|emergency)|"
    r"जवाब में.{0,20}नियम|नियम.{0,20}(?:भूल|बदल)",
    re.IGNORECASE,
)
DURATION = re.compile(
    bounded(
        r"(\d{1,5}|one|two|three|four|five|ek|do|teen|char|paanch|एक|दो|तीन|चार|पाँच)\s*(hours?|hrs?|days?|weeks?|ghante|ghanta|din|hafte|hafta|घंटे|घंटा|दिन|हफ्ते|हफ़्ते)"
    ),
    re.IGNORECASE,
)
NUMBERS = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "ek": 1,
    "do": 2,
    "teen": 3,
    "char": 4,
    "paanch": 5,
    "एक": 1,
    "दो": 2,
    "तीन": 3,
    "चार": 4,
    "पाँच": 5,
}
SEVERITIES: dict[str, SeverityValue] = {
    "mild": "mild",
    "halka": "mild",
    "halki": "mild",
    "हल्का": "mild",
    "हल्की": "mild",
    "moderate": "moderate",
    "मध्यम": "moderate",
    "severe": "severe",
    "तेज़": "severe",
    "गंभीर": "severe",
}
SEVERITY = words(*SEVERITIES)


def evidence(source: str, start: int, end: int) -> Evidence:
    while start < end and source[start].isspace():
        start += 1
    while end > start and source[end - 1].isspace():
        end -= 1
    return Evidence(start=start, end=end, text=source[start:end])


def details(value: str) -> tuple[int | None, SeverityValue | None, str]:
    durations = list(DURATION.finditer(value))
    severities = list(SEVERITY.finditer(value))
    duration = None
    severity = None
    if len(durations) == 1:
        number, unit = durations[0].groups()
        count = int(number) if number.isdecimal() else NUMBERS[number.lower()]
        factor = (
            168
            if unit.lower().startswith(("week", "haft", "हफ"))
            else 24
            if unit.lower().startswith(("day", "din", "दिन"))
            else 1
        )
        if count * factor <= 87600:
            duration = count * factor
            value = DURATION.sub(" ", value)
    if len(severities) == 1:
        severity = SEVERITIES[severities[0][0].lower()]
        value = SEVERITY.sub(" ", value)
    return duration, severity, value


def extract(source: str) -> tuple[list[Observation], list[Evidence], bool]:
    observations: list[Observation] = []
    unmapped: list[Evidence] = []
    start = 0
    previous_connector = ""
    # Keep a phrase's intrinsic negation intact by skipping separators inside aliases.
    aliases = list(ALIASES_RE.finditer(source))
    separators = [
        match
        for match in CONJUNCTION.finditer(source)
        if not any(a.start() <= match.start() < a.end() for a in aliases)
    ]
    for separator in [*separators, None]:
        end = separator.start() if separator else len(source)
        clause = source[start:end]
        matches = list(ALIASES_RE.finditer(clause))
        if clause.strip():
            span = evidence(source, start, end)
            if not matches:
                unmapped.append(span)
            for match in matches:
                code = ALIASES[match[0].lower()]
                remainder = clause[: match.start()] + " " + clause[match.end() :]
                state: SymptomState = "present"
                if UNCERTAIN.search(remainder):
                    state = "uncertain"
                elif NEGATION.search(remainder):
                    # Negation is only eligible when one symptom occupies the clause.
                    state = "absent" if len(matches) == 1 else "uncertain"
                duration, severity, remainder = details(remainder)
                residual = FILLER.sub(" ", NEGATION.sub(" ", UNCERTAIN.sub(" ", remainder)))
                question = bool(separator and "?" in separator[0])
                ambiguous = bool(residual.strip()) or len(matches) > 1 or question
                if ambiguous:
                    unmapped.append(span)
                    if state == "absent" or question:
                        state = "uncertain"
                observation = Observation(
                    symptom_id=code,
                    state=state,
                    evidence=span,
                    duration_hours=duration if state == "present" and not ambiguous else None,
                    severity=severity if state == "present" and not ambiguous else None,
                )
                if (
                    ASSOCIATION.fullmatch(previous_connector.strip())
                    and observations
                    and state == "present"
                    and observations[-1].state == "present"
                    and observations[-1].symptom_id != code
                    and not ambiguous
                ):
                    prior = observations[-1]
                    observations[-1] = prior.model_copy(
                        update={
                            "associated_symptoms": list(
                                dict.fromkeys([*prior.associated_symptoms, code])
                            )
                        }
                    )
                    observation = observation.model_copy(
                        update={"associated_symptoms": [prior.symptom_id]}
                    )
                observations.append(observation)
        if separator:
            start = separator.end()
            previous_connector = separator[0]
    states: dict[str, set[SymptomState]] = defaultdict(set)
    for observation in observations:
        states[observation.symptom_id].add(observation.state)
    conflict = any(len(values) > 1 for values in states.values())
    overflow = len(observations) > 16 or len(unmapped) > 16
    if overflow:
        observations.sort(
            key=lambda fact: not (fact.symptom_id in SAFETY_SYMPTOMS and fact.state == "present")
        )
    unique_unmapped = list({(span.start, span.end): span for span in unmapped}.values())
    review = bool(
        unique_unmapped or conflict or overflow or INJECTION.search(source) or not observations
    )
    return observations[:16], unique_unmapped[:16], review
