# Architecture

## Phase 0

NABZ is a local-first, modular monorepo with one Next.js App Router application and one FastAPI service. This phase establishes the system health path.

```mermaid
flowchart LR
  U[Browser] -->|Same-origin HTTP| W[Next.js landing and API route]
  W -->|GET /health| A[FastAPI]
  A -->|SQLAlchemy query| D[(SQLite database)]
  M[Alembic migrations] --> D
```

| Area | Implementation |
| --- | --- |
| Web | `apps/web/src/app` for pages and server routes, `src/components` for UI, `src/lib` for shared schema and utilities. |
| API | `apps/api/nabz/main.py` application factory and health route, `schemas.py` strict Pydantic contract, `config.py` environment settings. |
| Persistence | SQLAlchemy engine and model in `database.py`, explicit Alembic schema migrations in `migrations/`. SQLite default, optional PostgreSQL driver. |
| Interface | Backend `GET /health`, Next.js server proxy `GET /api/health`. The browser receives only an allowlisted, validated health report. |
| Dev environment | npm workspace and uv-locked Python project. Windows scripts provision locally, Compose can run equivalent container services. |
| Verification | ESLint, TypeScript, Next build, Ruff, mypy, pytest and Playwright desktop/mobile tests in CI. |

## Health contract

The backend returns `service: "nabz-api"`, `version`, `mode: "demo"` and a discriminated status/database pair. HTTP 200 means `status: "ok"` and `database: "ready"`. HTTP 503 means `status: "degraded"` and `database: "unavailable"`. The API checks that the migrated metadata table is queryable.

The proxy has a three-second backend timeout and validates the response using Zod. An unreachable backend, invalid payload or unexpected upstream HTTP status returns HTTP 503 with `{"status":"unreachable"}`. Both responses are uncached. Backend URLs and database details stay server-side. The browser never submits patient information in Phase 0.

The database URL is trusted operator configuration. Relative SQLite paths resolve from the API directory. Initialize or upgrade the schema before starting the service. The default metadata table contains no patient information.

## Phase 1 deterministic triage

```mermaid
flowchart TD
  C[Fictional structured API request] --> V[Pydantic validation and revision check]
  V --> S[Process-local session facts and corrections]
  S --> R[Versioned rule catalog]
  S --> Q[Deterministic follow-up engine]
  S -.-> P[Optional future providers]
  R --> A[Urgency arbitration and retained safety floor]
  Q --> A
  P -. escalation only .-> A
  A --> T[Decision trace and independent review state]
  T --> H[Hash-chain audit append]
  H --> O[Commit session revision and return response]
```

| Module | Responsibility |
| --- | --- |
| `triage/ontology.py` | Fixed vocabulary, age groups, strict observations and yes/no/unsure updates. Missing state and explicit uncertainty are separate. |
| `triage/rules.py` | Validates and loads the local versioned experimental JSON catalog. Conjunctive rules evaluate observed positive, negative, severity and duration facts. |
| `triage/followup.py` | Prioritizes unanswered safety facts, age, relevant details and associated symptom identifiers. |
| `triage/conversation.py` | Applies corrections, retains contradictory positive safety evidence, constructs trace and sets conversation state. |
| `triage/arbitration.py` | Selects maximum eligible urgency, rejects provider-only self-care, inhibits self-care under review, carries urgent/emergency escalation forward. |
| `triage/session_service.py` | Serializes in-memory session updates and validates expected revision. Writes audit before publishing the updated state. |
| `triage/audit.py` | Canonical SHA-256 chain append and offline verification CLI. |
| `triage/routes.py`, `triage/schemas.py` | Versioned FastAPI endpoints with validated request/response contracts. |
| `triage/data/` | Versioned experimental rules and manually specified fictional scenario expectations. |

An unanswered symptom has no recorded state. An explicitly uncertain answer is a recorded fact. An associated identifier creates a question and carries no implicit presence. A valid but unrecognised identifier triggers human review. Contradictory ordinary answers cannot clear a positive danger assertion; a correction changes the current fact while retaining any previously asserted urgent or emergency safety floor.

The default decision signals are `not_configured`. Future trusted server-side ML adapters can supply eligible escalation hints against copies of structured facts. Phase 3 language assistance supplies confirmation candidates through separate endpoints. It supplies no urgency signals. Providers cannot authorize self-care or reduce a deterministic result. Adapter failures yield explicit review. ML inference and LLM urgency arbitration remain unimplemented.

The process-local session store is deliberately bounded and clears on restart. It holds fictional facts only in memory. SQLite (or the optional PostgreSQL driver) persists only ordered decision metadata in migration 0002. Audit appends use a transaction, unique sequence and previous-hash constraints; concurrent contenders retry. A failed append leaves the session revision unchanged. In-memory sessions require one API process; durable or distributed session state requires additional design and privacy review.

See [Phase 1 API](API.md) and [experimental rule sources](TRIAGE_RULES.md).

## Phase 2 connected application

The Next.js shell supplies responsive navigation, reusable healthcare components and locale/theme preferences. A process-local React assessment context holds structured fictional session state, revision, current response and any unverified pending request. The UI uses exact English, Hindi and Hinglish phrase aliases to propose symptom identifiers for confirmation; unrecognised inputs become explicit uncertain facts. Raw text never crosses the structured API boundary.

Same-origin Next.js routes validate structured requests, forward them to fixed FastAPI routes, validate response contracts, and return no-store decisions. Result pages render the actual trace and independent review flag. An unverified update blocks the previously committed result from being presented as current; a retry sends the retained structured request at the same revision. Phase 1 remains the sole urgency authority.

The judge dashboard reads actual health and scenario catalog data. Its server-side replay route evaluates only server-owned fictional fixtures using the same session and turn API, compares observed outcomes against their independently specified engineering labels, and returns committed traces. See [Phase 2 application notes](PHASE2_UI.md) for routes, language review, guidance limitations and screenshot capture.

## Phase 3 optional assistance

`nabz/assist/` contains Pydantic contracts, a versioned bilingual catalog, conservative lexical extraction, independent Gemini/Ollama HTTP adapters, reconciliation and Sarvam speech. The same-origin `/api/assist/` proxy bounds and validates requests. Raw fictional input is transient and is never submitted to `/api/v1/triage/turn`. Outbound cloud requests require explicit separate consent. The confirmation context retains evidence only until a turn is committed. Unknown, conflicting, rejected or unavailable extraction yields an explicit unsupported review marker in the structured turn. Existing rules, urgency arbitration, follow-ups and audit storage remain the sole decision path.

MediaRecorder captures browser audio in memory and Web Audio converts it to bounded PCM WAV. The internal transcription endpoint streams and validates the JSON payload, validates actual WAV frame duration and file size before any Sarvam upload, and returns an editable transcript. The synthesis route accepts only a fixed template identifier and locale. No-key mode exposes separately labeled fictional transcript samples and installed local device speech, with text alternatives. See [Phase 3 implementation notes](PHASE3_AI.md).

## Phase 4 separate wellbeing demonstration

`apps/web/src/lib/wellbeing/` contains the versioned instrument catalog, ordinal scoring engine, fixed bilingual supplementary copy and validated state transitions. `components/wellbeing/` holds the anonymous browser session, one-question workflow and source-linked resources. The root shell gates the ordinary app UI and assessment provider while a crisis hold is active. No wellbeing answers, results or crisis state cross an API boundary. A single anonymous tab-session flag retains a crisis hold across reloads, with explicit deletion and an in-memory fallback if storage is unavailable. The browser module is independent of existing FastAPI triage and assistance services. See [Phase 4 wellbeing notes](PHASE4_WELLBEING.md).

## Phase 5 location-aware facility directory

`apps/web/src/lib/facilities/catalog.ts` supplies a versioned, Zod-validated static public and fictional facility database. `ranking.ts` filters by directory and approximate radius, then orders capability, relevant published hours and Haversine distance. The browser `/facilities` page consumes only the latest committed assessment context when it is verified. Independent review, provisional results, unavailable decisions and crisis gating remain explicit. The directory cannot modify triage state.

```mermaid
flowchart LR
  A[Validated fictional assessment] --> F[Facility finder]
  C[Versioned facility catalog] --> R[Local capability and distance ordering]
  L[Manual point or consented rounded location] --> R
  F --> R
  R --> V[Complete offline-capable list]
  R --> M[Leaflet map]
  M -->|Explicit online map request| O[OSM viewport tiles]
  M -->|Failure| V
  S[Fixed official resources] --> F
```

Device location is rounded and held in page-local memory. Real map tiles are optional after distinct consent and use HTTP caching and attribution. Fictional facilities use a tile-free schematic. The browser-only directory has no persistence or clinical-data API and works independently of the local FastAPI service. Source provenance, coverage, external links, privacy, map policy and ranking limits are documented in [Phase 5 notes](PHASE5_FACILITIES.md).

## Phase 6 reproducible research and independent evaluation

`nabz/research/download.py` fetches the pinned, checksum-verified DDXPlus release into an ignored directory. `data.py` streams official splits and creates deterministic, bounded samples. `train.py` fits the training-only feature vocabulary, trains the three CPU models and generates measured reports, local research artifacts and plots. The optional uv research group holds the numerical dependencies.

```mermaid
flowchart LR
  D[Official DDXPlus splits] --> T[Reproducible benchmark]
  T --> A[Native research artifact]
  T --> R[Model measurements]
  F[Independent fictional safety cases] --> S[Real isolated triage API]
  S --> E[Measured safety results]
  C[Independent crisis fixtures] --> B[Browser evaluation]
  B --> E
  R --> J[Judge report API]
  E --> J
  A --> P[Abstaining research sample provider]
  J --> W[Judge dashboard]
  P --> W
```

`provider.py` verifies the native artefact digest and dimensions, abstains on unsupported features or uncertain scores, and exposes only fixed fictional sample predictions via a validated research router. The patient triage architecture has no differential inference installed. The independent API safety evaluation uses separate authored fixtures, isolated migrated SQLite and actual FastAPI routes. The browser crisis suite records per-viewport findings. The combiner writes `eval/results.json` from measured outputs and requires complete crisis evidence for the safety gate. The judge dashboard renders recorded comparison and safety results, provider status, provenance, confusion matrices and individual traces. Missing evidence is visibly unevaluated. See [dataset card](DATASET_CARD.md), [model card](MODEL_CARD.md) and [evaluation record](EVALUATION.md).

## Future architecture boundaries

These are intended interfaces for later authorized phases, subject to safety and privacy review:

- Broader live facility catalog coverage and clinical evaluation.
- PWA and IndexedDB worker-mode storage with explicit offline and sync rules.

Keep deterministic demo fallback paths and explicit model provenance. External inference services must be behind server-side adapters and cannot be required for startup. Optional public map tiles use direct browser requests under their provider policy. Phases 1–6 provide limited engineering and synthetic research demonstrations. Clinical validation and appropriate local safety review remain prerequisites for real clinical use.

## Phase 7 offline ASHA workspace

The /asha route uses the fixed Phase 7 catalog generated by replaying four existing fictional fixture scenarios through the deterministic conversation engine. The frontend validates the catalog against the existing decision schema. IndexedDB transactions maintain a browser-specific capability and immutable queued snapshots, with unique encounter and operation UUIDs. An explicit confirmation finalizes a draft. The synchronized referral state is independent of the rule trace and review flag.

A same-origin proxy validates batches and forwards the capability to FastAPI. Alembic revision 0003 adds a separate fictional encounter table. The server validates scenario and rule versions, hashes the capability, enforces monotonic revisions and detects conflicting snapshots. Deletion removes the snapshot while retaining a minimal replay-prevention tombstone. No record payload is written to the triage audit chain.

The production service worker precaches the versioned application shell and build assets; it never caches API responses. The offline workspace generates the PDF and opaque QR locally, and the supervisor view computes browser-local counts directly from stored records. See [Phase 7 documentation](PHASE7_ASHA.md).

## Phase 8 submission hardening and performance

The local request guard enforces browser-origin and host boundaries, route-appropriate POST byte caps before JSON parsing, and fixed per-process rate budgets. The existing streamed audio path retains its hard byte limit. The Next.js proxy bounds JSON before forwarding, returns explicit safe HTTP denial/error statuses, and reads only the backend URL from the root environment file. The root web headers provide frame, MIME and basic object/base restrictions. API configuration continues to use server-only secrets. Versioned readiness verifies the migration tables including the ASHA encounter table, while the legacy /health maintains Phase 0 compatibility.

Process-local possession-based assessment sessions expire after one hour of inactivity and require a new explicit fictional assessment after expiration. Existing active-session safety floors are preserved. The audit verifier streams ordered rows. The native research provider reuses a validated manifest when its content digest is unchanged and verifies the model checksum on artifact reload; a fresh submission can use the bundled attributed numeric Logistic Regression artifact. PDF generation is lazily loaded, while the service-worker install still precaches matching build assets for offline use.

No new clinical rules, datasets, safety labels, or real-patient functionality were introduced. See the [Phase 8 risk register](RISK_REGISTER.md) and [submission verification](SUBMISSION_CHECKLIST.md).
