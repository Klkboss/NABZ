# Phase 1 experimental rule catalog

The catalog at `apps/api/nabz/triage/data/rules.v1.json` is version `1.0.0-experimental`. It is limited to fictional research demonstrations. Every entry records its intended population, explicit conjunction of conditions, ordinal urgency, public source, the source's page-review date, access date, status `experimental_unreviewed`, and limitations.

## Source research and context

The following public pages were opened on 18 December 2026. The source-version field records each displayed page review date.

| Rule IDs | Primary source and page review date | Intended context and experimental interpretation |
| --- | --- | --- |
| E-BREATH-001, E-COLOUR-001, E-CHILD-BREATH-001, U-BREATH-001 | [NHS Shortness of breath](https://www.nhs.uk/symptoms/shortness-of-breath/), 30 January 2024 | UK public guidance distinguishes extreme respiratory signs from less severe difficulty and gives separate child advice. Positive fictional danger signs escalate; ordinary unusual breathlessness gives an urgent category, with child-specific escalation. |
| E-CHEST-001, E-RESPONSE-001 | [NHS Heart attack](https://www.nhs.uk/conditions/heart-attack/), 31 March 2026 | UK public guidance on recognising possible serious cardiac presentations. The experiment represents specific chest pain reports and collapse with abnormal response. Other cardiac presentations are outside these rules. |
| E-STROKE-001 | [NHS Symptoms of a stroke](https://www.nhs.uk/conditions/stroke/symptoms/), 12 September 2024 | UK public recognition information for sudden neurological signs. The fictional question includes recent signs even if resolved. No diagnosis or examination is performed. |
| E-CRISIS-001 | [NHS Where to get urgent help for mental health](https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/), 23 October 2026 | UK public guidance for immediate danger and inability to maintain safety. Only an explicit immediate-risk sign is represented. This is a narrow escalation flag without a mental health assessment instrument. |
| S-COLD-001, S-COLD-002, SC-COLD-001 | [NHS Common cold](https://www.nhs.uk/conditions/common-cold/), 22 March 2024 | UK public guidance describes usual nasal presentations, home management, worsening symptoms and lack of improvement after ten days. GP-review language is mapped to the experimental SOON category. The mild, gradual nasal pattern within seven days is an engineering demonstration restriction with additional mandatory explicit negative answers. |
| S-RISK-001 | [NHS Respiratory tract infections](https://www.nhs.uk/conditions/respiratory-tract-infection/), 23 December 2024 | UK public guidance identifies pregnancy, older age, reduced immunity and long-term health conditions as reasons for professional review. The coarse fictional risk-context flag prompts SOON and human review. |

The [WHO Interagency Integrated Triage Tool](https://www.who.int/tools/triage) was also reviewed on 18 December 2026. The WHO describes its routine tool as designed for triage in emergency-unit facilities. Its clinical criteria and three-colour categories have been excluded from the NABZ rule catalog, which has a different setting, input quality and four-category demonstration interface.

These sources describe UK public services or facility care, with different local pathways from India. NABZ supplies ordinal experimental labels only, without claiming a time-to-care threshold, a diagnosis, clinical eligibility for home management, or local pathway validation. False negatives and false positives are foreseeable because the ontology covers only a few signs.

## Rule loading and evaluation

- The engine reads the local JSON file, validates each rule's shape, symptom identifiers, unique IDs, canonical HTTPS NHS source URL, dates, review status and limitations, and fails startup if the catalog is invalid. No network calls occur during decision evaluation.
- Conditions require an explicit confirmed state, concrete severity, or known duration in hours. Missing and uncertain facts never match either a positive or a negative state condition. Conflicting positive assertions can conservatively match escalation rules while the trace flags the conflict.
- Each rule uses a conjunction. Alternatives are separate rules. Matching rules and their exact conditions remain in the decision trace even when another signal wins.
- A SELF_CARE rule must restrict population to age 18–64, require the supported positive mild gradual nasal pattern within the seven-day demonstration boundary, and explicitly deny the mandatory safety screen. Any uncertainty, conflict, unsupported identifier, risk context, other concern or configured provider failure withholds SELF_CARE and requires human review. An eligible external escalation may raise urgency.
- Emergency and urgent outcomes persist as an in-session safety floor. Correcting an earlier danger report records the correction and retains the previous escalation, including positive danger reports corrected within the same request.
- Changes to a rule's conditions or evidence require a new catalog version, retention of the historical catalog, and review of its explicitly specified scenario expectations. The audit chain records the named rule version; an independent rule archive is needed to substantiate historical rule content.

## Evaluation labels

`scenarios.v1.json` stores manually specified expected outcomes separate from engine evaluation. Labels are fictional engineering expectations based on source context and the conservative software policy. They have no clinician adjudication or external validation. Integration tests replay each scenario through the real request-validation, conversation, rule, arbitration, audit and response path. See `BUILD_STATUS.md` for executed test results.
