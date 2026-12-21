# Threat model

## Assets and boundaries

Phase 0 and Phase 1 run locally using a browser, Next.js server, FastAPI server and SQLite database. Optional Compose services communicate over the internal network. The health endpoints publish service name, version, mode, readiness and status. Phase 1 accepts explicitly fictional structured API requests, keeps their facts in process memory, and persists minimal audit metadata. There are no patient records or provider credentials required.

Trust boundaries are the browser/server interface, Next.js/API interface, API/database interface and developer/operator configuration. The server-side backend URL and database connection URL are trusted configuration, never user-controlled inputs.

| Threat | Phase 0–1 control | Residual risk |
| --- | --- | --- |
| Secret exposure in repo or browser | Ignore live env files, server-only configuration, safe example defaults. | Operator could commit secrets elsewhere or misconfigure deployment. |
| Malformed upstream responses | Strict Zod/Pydantic health schemas, status checking, bounded proxy timeout. | Compromised trusted backend can still lie about readiness. |
| Information disclosure | Only allowlisted health fields, generic upstream failure, no patient data collection. | API docs and version are visible to anyone with local access. |
| Unauthorized access | Loopback binding in scripts and published Compose ports. | No authentication or authorization. Shared hosts and external exposure are outside Phase 1 scope. |
| SQL injection or unintended data modification | SQLAlchemy query without user input, migration-managed schema. | Future write endpoints need validated inputs and access controls. |
| Denial of service | Proxy request timeout, local development boundary. | No production rate limits or resource isolation guarantees. |
| Dependency compromise | Lockfiles and dependency installation in CI. | Requires ongoing dependency review and security maintenance. |
| Persistence and data loss | Local ignored database directory, named Docker volume, explicit migrations. | No backup/restore policy or encryption at rest verified. |
| Prompt injection or forged provider signals | Strict structured schema rejects free text and extra fields; unsupported coded identifiers require review. Provider adapters are server-side only, absent by default. | A user can misrepresent facts, and a simulation acknowledgment cannot prove the input is fictional. |
| Unsafe downgrade through conflicting answers or replay | Explicit correction, retained safety floor, revision checks and independent review state. | Process restart loses fictional session state; there is no authenticated clinician review. |
| Audit modification or chain fork | SHA-256 canonical metadata and unique sequence/previous-hash constraints. Insert-only service and offline verifier. | Database administrators can rewrite or truncate a chain. A trusted independently retained head detects many changes; no external signed anchor exists. |
| Session identifier leakage or excess memory | Random UUIDs, local-only deployment, bounded process-local session/fact counts, no-store responses. | IDs act as capabilities in the local prototype; no authentication, multi-process routing or persistent session restoration. |
| Validation response disclosure | Generic validation errors avoid returning submitted raw content; audit records only anonymous session ID, timestamp, rules version, category, rule IDs and hash-chain/order metadata. | Debug logging, filesystem access and operator misuse require further review before non-demo use. |

## Requirements before adding sensitive features

Establish consent, strict data minimization, retention/deletion, authorization per user/role, secure transport, encryption and access auditing. Review provider contracts, prompts, logs, telemetry, third-party transfers, location privacy and audio handling. Threat-model prompt injection and unsafe model outputs. Plan offline device storage, loss and sync conflict handling before implementing ASHA worker features.

Phase 2 remains a local fictional research prototype. The Next.js browser holds raw fictional input only in page memory, converts it to constrained identifiers and explicit uncertainty, and forwards only structured facts after confirmation. Only language and theme preferences persist in browser storage. A failed turn preserves its structured request and prevents previous-result display until a verified response arrives. Dashboard evaluation accepts a scenario selection and replays trusted server-owned fixture requests; arbitrary client-supplied fixture payloads are rejected. No penetration test or security certification has been conducted.

## Phase 3 additional boundaries

| Threat | Control | Residual risk |
| --- | --- | --- |
| External transfer without consent | Gemini text and Sarvam audio require a distinct explicit opt-in. Speech synthesis sends only fixed templates with opt-in. Demo defaults use no cloud. | Provider-side retention and account policy depend on the external operator. Fictional use remains mandatory. |
| Prompt injection or hallucination | Isolated provider message, no tools, authoritative ontology, strict JSON and exact evidence checks, independent deterministic facts, explicit confirmation and review on rejected output. | Lexical recognition and model semantics can be wrong. Confirmation and human review remain necessary. |
| Voice recording resource exhaustion | 25-second browser timer, 2 MiB capture and PCM upload limit, bounded proxy/API body, WAV frame validation, upstream timeouts and bounded responses. | Local development lacks production rate limiting, authentication and resource isolation. |
| Speech generated from unsafe advice | Server-owned template allowlist and equality check with displayed text. Arbitrary synthesis text is rejected. | Prototype wording and translations lack independent clinical approval. |
| Raw text/audio retention | Memory-only assistance requests, no raw data in audit, no uploaded files on disk, no-store responses, cleanup on cancel/unmount and after commitment. | Browser/OS memory, developer tools, external provider processing, crash dumps and logging configured outside NABZ are outside application retention guarantees. |
| Ollama proxy or cloud routing | Loopback-only URL, no redirects, cloud-tag rejection and documented local-only Ollama configuration. | Operator must use a trusted local server and disable its cloud features. |

## Phase 4 wellbeing boundaries

| Threat | Control | Residual risk |
| --- | --- | --- |
| Incomplete questionnaire produces false reassurance | Strict length and ordinal validation with no score or band for any missing answer. | Complete scores are still screening summaries with no clinical diagnosis or assurance of safety. |
| Crisis bypass or prompt injection | Any non-zero PHQ-9 item 9 triggers a latched state before scoring. Strict events reject model output and unknown fields. Root shell gates ordinary workflows, including upon reload. | Explicit deletion ends the fictional session. Browser storage administration, other tabs/devices and modified client code are outside the local demo's trust boundary. |
| Sensitive data disclosure | Explicit fictional consent, in-memory answers, no network calls, server logs, persistent results or raw conversation. Session storage contains only one anonymous crisis hold bit. | That bit can signal a sensitive event. Local browser access, memory inspection or browser restoration remain possible. |
| Failure of AI or API service | Pure browser state machine and fixed source-linked crisis message require no provider or backend. | The application must load before screening can run. Browser storage denial limits the hold to memory. |
| Accidental calls or contacts | Official support numbers are plain text and official informational links are deliberate, no-referrer actions. | A user can independently choose to contact support. |

See [Phase 4 wellbeing notes](PHASE4_WELLBEING.md) for source provenance, retention and deletion, translation scope and clinical review status.

## Phase 5 facility discovery boundaries

| Threat | Control | Residual risk |
| --- | --- | --- |
| Location disclosure | Explicit one-request consent, coordinate bounds validation, rounding to two decimal places, page-local memory and clear control. No NABZ location endpoint or storage. | Browser and OS location providers have their own privacy behavior. In-memory coordinates may be visible to the device owner. |
| Third-party map network exposure | Separate online map action with disclosure, direct OSM viewport requests, standard Referer and cache behavior, no offline tile download. | Tile requests reveal viewed area and network metadata to the provider. |
| Stale data, incorrect coordinates or fabricated facility services | Versioned validated catalog with source/date, physical coordinate provenance, bounded radius and explicit unknowns. Fictional records segregated. | Public source accuracy and current availability require verification. |
| Provider or map module failure | Tile-free schematic and always-available full list. Tile errors, import failures and timeout result in visible fallback. | The local app assets must load first. |
| Unintended external transfer | Explicit external link actions use public destination coordinates and no assessment identifiers or device origin. | External websites set their own privacy terms and may request location. |

See [Phase 5 facility discovery notes](PHASE5_FACILITIES.md).

## Phase 6 research boundaries

| Threat | Control | Residual risk |
| --- | --- | --- |
| Training label leakage or changed evaluation split | Pinned checksummed official split archives, training-only vocabulary, explicit exclusion of target and differential columns, cross-split feature-duplicate exclusion and independent authored safety fixtures. | Synthetic generator dependencies, rare classes and pilot test exposure restrict generalization. |
| Untrusted model file or arbitrary user-driven inference | Trusted local native numeric JSON or LightGBM artifacts with SHA-256 and dimension checks, no runtime pickle loading, fixed server-owned sample IDs with validated probabilities and abstention. | A trusted operator can change both a local artifact and its manifest. |
| Differential used as clinical urgency | Research-only route, no triage mapping, compatible adapter cannot propose an eligible urgency. Independent deterministic and browser crisis gates continue. | Synthetic testing does not establish real-world safety. |
| Fabricated or stale evidence | Versioned report assembled from actual benchmark and complete API/browser evaluation evidence. Missing or malformed report displays NOT EVALUATED. | Report integrity relies on trusted local operator and reproducible execution. |
| Data retention | Synthetic official data and artifacts stored in ignored local directory. Reports contain public dataset metadata and authored fictional engineering traces. | Model inference, clinical validation and deployment require additional review before patient use. |

## Phase 7 offline and synchronization boundaries

Fictional records and the workspace capability are stored in IndexedDB and accessible to the local browser profile. No real records, free text, patient identities or provider credentials are accepted. The random bearer capability is sent only after explicit sync consent to the same-origin proxy and local API; the API persists its digest. There is no real worker identity, supervisor role, cross-device recovery or encryption-at-rest guarantee. A stolen browser profile or capability compromises that workspace. Idempotency, conditional revision updates, immutable scenario metadata and tombstones prevent ordinary duplicate and conflicting writes; the client exposes conflicts and retries. Clearing site data before acknowledged deletion can orphan the server snapshot. The service worker caches public shell assets only, excludes API responses and retains no patient data. See [Phase 7 privacy and offline notes](PHASE7_ASHA.md).

## Phase 8 security boundary

The local backend request guard and same-origin web proxy reject cross-origin writes, bound POST payloads before JSON parsing and enforce process-local, endpoint-specific request budgets. The browser-facing response includes MIME and framing protections. No general public identity, authorization, network transport or distributed abuse protection is claimed. The one-hour assessment inactivity expiry ends the fictional process-local session; it does not clear safety flags inside an active session.

The source-only submission includes attributed numeric research artifacts and excludes private environment configuration, raw dataset archives, local databases, caches, traces and executable pickles. Root environment configuration loads only the backend URL into the web configuration; private provider configuration is backend-side. The complete [security audit and residual risks](RISK_REGISTER.md) cover actual measured advisory checks, scope, cross-origin behavior, session retention and production blockers.
