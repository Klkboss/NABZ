# Safety case

## Status and intended use

NABZ is an experimental hackathon project without clinical validation. Phase 0 established system readiness reporting. Phase 1 adds a deterministic experimental categorization engine for explicitly fictional structured scenarios. Outputs are ordinal engineering demonstrations with a separate human review state. Real patient input, diagnosis, medical differential, treatment, referral and clinical evaluation are outside the current scope.

## Phase 0 safety claims and evidence

| Claim | Evidence or verification |
| --- | --- |
| The software identifies itself as a research prototype. | Landing page and API description. |
| No real patient data is needed. | Health-only API, metadata-only migration, no patient input or audio capture. |
| No external AI provider is needed. | Default SQLite setup, server health proxy and no provider integrations. |
| Database failure is visible. | API 503 response, validated proxy response, UI error/retry behavior. |
| Inputs/outputs have defined boundaries. | Strict Pydantic response models and strict Zod validation of upstream responses. |

See `BUILD_STATUS.md` for executed checks. These engineering checks do not constitute clinical evidence.

## Hazards and planned mitigations

| Hazard for a future phase | Required design response |
| --- | --- |
| Missed urgent condition or under-triage | Reviewed deterministic safety rules, escalation precedence, test coverage of missing and conflicting inputs. |
| Over-triage or confusing advice | Clearly explain urgency boundaries and uncertainty, use reviewed content and evaluate errors. |
| LLM extraction or speech recognition errors | Treat provider output as untrusted, validate structured results and support user confirmation and fallback. |
| Misleading ML differential | Research-only framing, model provenance, limitations and genuine evaluation on appropriate data. |
| Language or accessibility barriers | Test Hindi/English localization, comprehension and accessibility before claiming support. |
| Provider, network or offline failure | Deterministic safety path, explicit failure state and careful offline data handling. |

## Phase 1 engineering safety claims

| Claim | Implementation and verification |
| --- | --- |
| A positive experimental red flag remains visible despite conflicting or corrected answers. | Positive evidence is retained on ordinary conflict; urgent and emergency safety floors persist through explicit correction, including same-turn corrections. Fictional scenario and unit tests exercise these paths. |
| Unanswered and uncertain facts do not imply absence. | Explicit separate states and direct conditional matching. Unknown associated identifiers create questions or review. |
| Self-care is a tightly gated demonstration category. | A matching adult-only mild pattern, complete explicit negative safety screen and absence of review reasons are required. Other presentations abstain or escalate. |
| Provider failure cannot downgrade the result. | Offline default signals and explicit unavailable state, escalation-only eligibility, review on configured provider failure; injected-adapter tests verify the behavior. |
| Decisions expose traceable evidence. | Confirmed reported facts, uncertainty, conflicts, applicable and matched rules, exact conditions, source dates, retained rules, signal availability and review reasons. |
| Audit persistence is required for a successful decision turn. | Hash-chain transaction and session revision check, metadata-only storage, offline integrity verifier and tampering tests. |

Sources are public NHS pages describing UK care-seeking contexts. The [rule research record](TRIAGE_RULES.md) documents source dates, limitations, and why facility-based WHO IITT criteria were not adopted for this prototype. The labels, question wording and mappings lack clinical review, Indian pathway evaluation, pediatric/obstetric validation and measurement of clinical error rates.

Review is a software output. A human reviewer or escalation pathway is not connected in Phase 1. A fictional emergency result is returned immediately even when other questions are unanswered. Explicit unsafe states persist for the lifetime of a session; a process restart ends that session and is not a clinical clearance mechanism.

## Evidence gates for later phases

Clinical sources must be identified, accurately represented and reviewed before encoding medical logic. Keep rule revisions, source citations, test fixtures and evaluation methods traceable. Record the source, date and limitations of datasets and model results. Synthetic checks cannot establish clinical performance.

Before patient-facing use, obtain appropriate clinical, privacy and security review, evaluate foreseeable harms, and document intended users, escalation pathways and limitations. No clinical validation or clinical performance metrics are claimed in the completed phases.

## Phase 2 presentation safety

The frontend accepts fictional participation consent and confirms proposed structured symptoms before sending them to FastAPI. It does not calculate a clinical urgency. A retained unverified request blocks the previous result until an actual committed response arrives, including when the user navigates back to the result page. The UI presents urgency with text and an icon, displays human-review requirements independently, and labels an unanswered follow-up as paused when a safety escalation occurs.

The English and Hindi prompt wording is checked against the actual backend ontology. An unknown prompt falls back to original wording. Next-step copy is general fictional demonstration guidance and references India's official ERSS information for real emergencies; clinical-language and local care pathways remain unapproved for patient-facing decisions. See [Phase 2 application notes](PHASE2_UI.md).

## Phase 3 language and speech safety

The assistance service is a separate proposal path. It maps explicit lexical facts, preserves contradictory reports, and validates provider JSON against the fixed ontology. Provider-only paraphrases are uncertain suggestions. Unrecognised or unverified evidence, provider failure and injection-like input require human review. The UI presents source text, polarity and available details for confirmation and sends only the resulting structured updates to the unchanged deterministic engine. No provider can propose an urgency category or change the rules.

Speech synthesis uses a versioned allowlist of existing fictional questions and next-step guidance. The UI verifies the returned template text against the displayed text before playback. A failed transcription produces no invented transcript. A separate simulated sample is explicitly labeled. Text alternatives remain available, and recorded audio is bounded, transient and sent to Sarvam only after cloud consent. Engineering verification of translations and request formats cannot establish clinically appropriate speech recognition, translation accuracy or real-world triage safety.

## Phase 4 screening safety

The separate fictional adult wellbeing module uses published PHQ-9 and GAD-7 wording and scoring bands. A complete total requires every scored response. The PHQ-9 functional-impact question is unscored. Neither a low total nor a zero or missing item 9 response establishes safety. A positive item 9 immediately enters the deterministic crisis hold, including with missed earlier items. The state gates ordinary assessment and screening navigation before a result can appear. Fixed support content links to official resources and remains available without API or provider access. Ending the fictional session deletes its state. Source and translation provenance, privacy boundaries, and outstanding human approval of crisis and result copy appear in [Phase 4 wellbeing notes](PHASE4_WELLBEING.md). Real screening and crisis assessment require qualified clinical support and further validation.

## Phase 5 facility discovery safety

| Hazard | Engineering control |
| --- | --- |
| Maps or location delay assistance | Fixed ERSS emergency information is displayed before any map or geolocation action. The Phase 4 crisis hold still gates the route. |
| Nearby site appears clinically suitable | The local engineering ordering uses documented general capability, relevant published hours and approximate distance. Unconfirmed capability and mismatch are explicit. |
| Directory information is outdated or incomplete | Every published record displays source links and source review date. Unknown opening hours remain unknown, coverage is stated and availability must be confirmed. |
| Simulated facility confused with a real destination | Separate directory modes, fictional name and provenance labels, synthetic coordinates, tile-free schematic and no real fictional contact or directions. |
| Failed assessment or untrusted URL establishes urgency | The route uses the committed validated result context and shows pending or unverified state. Facility ranking never changes urgency or review. |

Independent clinical and clinical-language review of the ranking strategy, escalation copy, facility suitability and local pathways remains pending. See the [Phase 5 source and ranking record](PHASE5_FACILITIES.md).

## Phase 6 research safety

The DDXPlus benchmark measures simulated pathology prediction and top-k ranking, separately from the independent fictional urgency evaluation. The research router accepts only fixed sample IDs, validates local native-format model artifacts and probability output, and abstains for unsupported, missing, uncertain or unavailable input. The compatible triage adapter supplies no eligible urgency and is outside the patient decision path. Synthetic safety expectations were authored before running the actual API. Emergency abstentions count as missed emergency actions and fail the CI gate. A positive PHQ-9 item 9 continues to latch the crisis hold throughout ordinary browser workflows. The browser evaluation separately checks crisis bypass attempts. Metrics remain limited to the curated fictional fixtures and synthetic data. See [model card](MODEL_CARD.md) and [evaluation](EVALUATION.md).

## Phase 7 ASHA safety

The offline catalog replays the exact supported fictional scenarios using the existing deterministic engine. It requires explicit confirmation, retains rule version, facts, source references and independent review, and never modifies the category based on a sync or referral operation. The catalog contains no self-care authorization. Missing or unsupported information remains subject to review. The existing crisis gate takes priority over the workspace; the PDF includes a research disclaimer and only an opaque encounter reference in its QR. Clinical and clinical-language review are pending. See [Phase 7 notes](PHASE7_ASHA.md).

## Phase 8 final review

Phase 8 adds request and session protections without changing urgency labels, red-flag rules, or the static crisis latch. Rate or payload rejection returns a service error; stale and expired sessions cannot produce a fresh low-urgency result. The research artifact remains judge-only and confirmation remains necessary for all structured symptoms. The source provenance spot-check and residual clinical, privacy, licensing and deployment limitations are documented in [the risk register](RISK_REGISTER.md). No independent clinical or DPDP validation is claimed.
