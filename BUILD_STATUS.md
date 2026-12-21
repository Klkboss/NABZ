# Build status

**Project:** NABZ · SnowCode 2026 · AI for Healthcare  
**Team:** Nova (Uday Chahal and Kushagra Chauhan)  
**Authorized phase:** Phase 8

**Status:** Phases 0–7 preserved. Phase 8 is validated and ready for a local synthetic-only hackathon submission. 134 backend tests passed; all 164 final browser cases were verified across the full clean regression and corrected offline rerun. Independent model replay, synthetic emergency/crisis gates, actual Windows startup, PWA install and server-stopped restart passed. Clinical, clinical-language, privacy/legal and public deployment review remain pending.

## Phase 0 implementation checklist

- [x] Inspect development environment and installed tools.
- [x] Initialize Git repository on `main`.
- [x] Establish modular npm/uv monorepo architecture.
- [x] Scaffold Next.js/TypeScript/Tailwind/shadcn-style frontend and FastAPI/Pydantic backend.
- [x] Configure same-origin frontend-to-backend health proxy.
- [x] Add SQLAlchemy SQLite initialization and versioned Alembic migrations, with optional PostgreSQL driver.
- [x] Supply root `.env.example` and ignore local credentials and databases.
- [x] Supply optional Dockerfiles and Compose configuration.
- [x] Add Windows `setup.bat` and `start.bat`.
- [x] Implement validated backend health endpoint and database readiness check.
- [x] Implement responsive NABZ landing page and health UI.
- [x] Configure ESLint, TypeScript, Ruff, mypy, pytest, and Playwright.
- [x] Add GitHub Actions CI workflow.
- [x] Document README, AGENTS, build status, architecture, safety and threats.

## Environment inspected

Windows, Node.js 24.13.0, npm 11.6.2, Git 2.48.1, uv 0.12.12, Python 3.12.6 (local API virtual environment). PowerShell execution policy disallows npm.ps1, so use `npm.cmd` or Command Prompt. Docker was not installed. Dependency resolution generated real npm and uv lockfiles.

## Phase 0 verification (historical)

| Check | Outcome |
| --- | --- |
| Frontend lint (`npm run lint`) | Passed, zero warnings and errors, including final rerun. |
| Frontend types (`npm run typecheck`) | Passed, including final rerun. |
| Production build (`npm run build`) | Passed, including final rerun; static landing page and dynamic health proxy generated. |
| Backend lint (`uv run --locked ruff check .`) | Passed. |
| Backend formatting (`uv run --locked ruff format --check .`) | Passed; 8 files formatted. |
| Backend types (`uv run --locked mypy nabz migrations tests`) | Passed; 8 source files. |
| Initial pytest suite | Passed, 3 tests in 69.62s. Covers migration/repeated upgrade/downgrade, degraded database and strict schema. One upstream Starlette TestClient deprecation warning. |
| Windows setup (`setup.bat`) | Passed, exit 0. Clean npm install (375 packages), locked uv environment checked, and database migration applied. |
| Windows startup (`start.bat`) | Passed after replacing the detached-console launcher with a foreground process supervisor. Both Uvicorn and Next.js reported ready. Ctrl+C stopped both services; the four test ports had no remaining listeners. Node launcher syntax check passed. |
| Live health API and frontend communication | Passed. Direct API and proxy returned HTTP 200 with identical demo health payload and database ready; landing page HTTP 200. |
| Playwright (`npm run test:e2e`) | Passed, 4 tests in 2.9 minutes using installed Chrome, desktop and mobile. Real API/proxy and browser rendering, manual retry and simulated unavailable backend. |
| Docker Compose runtime | Not run (Docker unavailable). Compose YAML parsed successfully. |
| PostgreSQL runtime | Not run (no PostgreSQL instance provisioned). |
| GitHub Actions hosted CI | Configured and YAML parsed successfully; no remote workflow run verified. |

## Phase 1 implementation checklist

- [x] Read persistent engineering requirements, previous build status and architecture.
- [x] Structured symptom ontology, age group, duration, severity, presence, absence, uncertainty and associated/unanswered symptoms.
- [x] Versioned local rule catalog with source provenance, intended context and unreviewed limitations.
- [x] Deterministic four-level urgency arbitration, independent review, eligible future signal interfaces and retained safety floor.
- [x] Deterministic follow-up, explicit correction and conflict handling.
- [x] Structured explainability trace including matched and retained rules and provider availability.
- [x] Append-only metadata hash chain, Alembic migration 0002, offline verifier.
- [x] Versioned session, turn, health and fictional scenario endpoints.
- [x] Independently specified fictional engineering expectations and automated unit/integration tests.
- [x] README, API reference, safety case, threat model, source research and architecture updated.

## Phase 1 verification

| Check | Outcome |
| --- | --- |
| Backend lint and formatting (`uv run --locked ruff check .`, `ruff format --check .`) | Passed, 25 files formatted. |
| Backend strict mypy (`uv run --locked mypy nabz migrations tests`) | Passed, 25 source files. Initial return-type inference issue corrected. |
| Backend pytest (`uv run --locked pytest`) | 63/63 passed in 29.35 seconds, one existing upstream TestClient deprecation warning. All 21 separately labelled fictional scenarios replayed through the API; expected labels unchanged. |
| Frontend lint, type check and production build | Passed with Phase 1 landing text. |
| Playwright Phase 0 regression (`npm run test:e2e`) | 4/4 desktop and mobile tests passed in 4.3 minutes using installed Chrome. Production frontend, actual FastAPI health proxy and retry behavior verified. |
| Local migration 0002 and schema check | Passed; default database at 0002 (head), Alembic check reported no new upgrade operations. |
| Live Phase 1 API and legacy health | Passed on isolated local smoke-test database. Both health endpoints returned HTTP 200. All four urgency categories, ambiguous-case abstention and provider-outage emergency successfully replayed. |
| Audit CLI | Passed, six persisted smoke-test decision events verified with independently retained head. Default database verified valid with zero decision events. Unit/integration tests cover concurrent appends, metadata tampering, suffix deletion and failed audit persistence/retry. |

## Phase 2 implementation checklist

- [x] Reviewed persistent requirements, project README, previous build status and actual API contracts.
- [x] Healthcare visual system with responsive navigation, light/dark themes, large controls, reduced motion and bilingual typography.
- [x] Landing page with branded hero, assessment entry, mental wellbeing, facility finder and upcoming ASHA workspace.
- [x] Connected fictional consent, guided and constrained text symptom input, confirmation, follow-up, result and correction workflow.
- [x] Versioned same-origin structured API proxy with runtime response validation, exact-revision retry and stale result protection.
- [x] Backend-returned urgency, independent review, facts, rules, sources and decision trace.
- [x] English and Hindi dictionaries, exact-phrase Hindi/Hinglish compatibility, live question parity and future locale architecture.
- [x] On-demand judge dashboard using actual health, catalog and fixture replay outcomes, without invented metrics.
- [x] Added tests for mobile 360/390, tablet 768 and desktop 1280, plus 1440 layout check.
- [x] Updated application documentation and captured 21 actual final application screenshots at the requested widths.

## Phase 2 verification

| Check | Outcome |
| --- | --- |
| Phase 0/1 backend Ruff, format, mypy and pytest | Passed. 63/63 tests in 5.82 seconds; 25 source files checked; one existing upstream TestClient warning. |
| Frontend lint (`npm run lint`), types (`npm run typecheck`), production build (`npm run build`) | All passed on the final code. Lint had zero errors or warnings. All route pages and dynamic proxy handlers built successfully. |
| Initial Playwright responsive run | 28/36 passed; eight assertion failures were caused by a hex-color shorthand parser and ambiguous selection of Next.js's separate route announcer. Corrected assertions without changing expected outcomes. |
| Final Playwright responsive run (`npm run test:e2e`) | 36/36 passed in 2.3 minutes using installed Chrome. Nine tests each at 360×800, 390×844, 768×1024 and 1280×900; additional desktop layout check at 1440. |
| Real assessment and safety | All requested viewports completed the fictional self-care workflow and passed urgent/emergency/soon/review, correction, real retry, stale-result protection, raw-text isolation and Phase 0 health regression tests. |
| Accessibility and language | Passed keyboard navigation, labelled controls, reduced-motion, touch-target and light/dark semantic text contrast checks (4.5:1 threshold); all 18 backend safety/detail questions matched reviewed Hindi demonstration wording. English, Hindi and Hinglish input exercised in the real workflow. |
| Judge dashboard replay | Live desktop suite matched 21/21 fictional engineering scenario labels across 23 turns, including expected invalid requests; source-linked decision traces and per-turn comparison inspected. No clinical metric is claimed. |
| Screenshots | 21 final Chrome captures in `docs/screenshots/phase2/`, including all four viewport widths, dark Hindi, emergency result, and dashboard. Representative actual screenshots visually inspected. See [screenshot index](docs/PHASE2_UI.md#screenshot-index). |

**Total automated tests in Phase 2 verification:** 99 passed (63 backend, 36 browser). The test database was isolated from the default local demo database. No backend triage rules, expected fixture labels, or Phase 0 API contracts were modified.

## Phase 3 implementation checklist

- [x] Reviewed AGENTS, build status, prior implementation documents and current official provider contracts.
- [x] Server-only configurable Gemini and loopback Ollama adapters with deterministic default and strict structured-response validation.
- [x] Bounded multilingual extraction with source spans, explicit negation, uncertainty, duration, severity, associations, missing information and confirmation.
- [x] Existing deterministic triage engine, urgency arbitration, review flag, corrections, session revisions and audit chain preserved.
- [x] Browser microphone permission, start/stop/cancel, bounded in-memory WAV conversion, explicit cloud consent and editable transcripts.
- [x] Sarvam STT and approved-template TTS adapters, explicit simulated sample, device-local speech fallback, playback and text alternative.
- [x] Safe fallback for unavailable providers, invalid output and network error. Unsupported and contradictory input retains a review marker.
- [x] API contracts and provider research, safety, privacy, architecture and run documentation updated.
- [x] Backend and frontend build validation, actual no-key response latency measurement.
- [x] Final full responsive Playwright run and audit verification.

## Phase 3 verification

| Check | Outcome |
| --- | --- |
| Backend Ruff lint and format | Passed. All 34 checked files formatted. |
| Backend dependency lock | Passed, `uv lock --check --offline` resolved 38 packages. HTTPX is a locked runtime dependency for optional providers. |
| Backend strict mypy | Passed, 34 source files. |
| Backend pytest | 119/119 passed in 6.73 seconds (63 existing tests plus 56 Phase 3 cases), with one pre-existing upstream Starlette TestClient/httpx deprecation warning. Tests use fictional inputs and controlled HTTP transports for cloud/local provider contracts. |
| Frontend lint, type checking, production build | Passed, zero lint errors/warnings. Next.js 16.5.3 production build includes the new dynamic assistance proxy. |
| Initial Playwright | 52/56 passed across all four viewports. Four permission-denial assertions located both the correct error and the Next.js route announcer. Error text was correctly rendered. Scoped the assertions to the voice-input region without changing the expected outcome. |
| Final Playwright | 56/56 passed in 3.7 minutes using installed Chrome and real isolated FastAPI/production Next.js services. 14 tests per viewport (360, 390, 768, 1280 pixels). Synthetic microphone capture, simulated permission denial, approved template parity in English/Hindi, device playback control stub, explicit transcript editing/confirmation and disconnection emergency/review verified alongside Phase 0–2 regressions. |
| Audit verifier | Passed on the accumulated isolated E2E database, 644 hash-chained fictional decision events verified; no integrity errors. The database includes prior runs. |
| Gemini, Ollama, Sarvam real inference | Not run. Gemini and Sarvam credentials were not configured, and Ollama was not installed. Request/response adapters and error handling were tested using mock transports; no live inference or recognition accuracy is claimed. |

**Total automated tests in final Phase 3 verification:** 175 passed (119 backend and 56 browser). The Phase 2 assertion for unsupported negation now uses `no rash` because Phase 3 explicitly recognises `no chest pain`; the supported-negation behavior is checked independently in backend and connected browser tests. The unsupported-text expectation remains unchanged. The former disabled-microphone assertion now verifies the new recording control is enabled.

### Phase 3 measured local HTTP latency

Windows 11 (10.0.26300), Python 3.12.6, httpx 0.29.0, actual isolated Uvicorn server on `127.0.0.1:8002`, deterministic and demo modes, no API keys. Measurements use 3 warm-up calls then 30 sequential requests per operation over a persistent HTTP connection, with client-side monotonic elapsed time including HTTP and JSON validation. The process was terminated after measurement.

| Operation | Provider/mode | Median | 95th percentile | Min–max |
| --- | --- | ---: | ---: | ---: |
| Extract mixed English/Hinglish fictional phrase | deterministic | 2.15 ms | 2.62 ms | 1.62–2.63 ms |
| Fetch Hindi fictional sample transcript | demo/simulated | 2.08 ms | 3.13 ms | 1.72–5.37 ms |
| Resolve Hindi approved urgency template | browser/device | 3.04 ms | 3.93 ms | 1.76–4.82 ms |

Sample retrieval and template resolution are endpoint latency measurements. They provide no measurement of actual speech recognition or synthesis. Synthetic microphone and simulated device voice control tests exercise browser wiring. Live Sarvam, Gemini, Ollama and OS speech playback latency remain unmeasured.

## Phase 4 implementation checklist

- [x] Reviewed existing engineering safeguards and verified public instrument forms, reuse permission, scoring studies, Hindi sources and official Indian support resources.
- [x] Implemented browser-only, separate PHQ-9 and GAD-7 instrument catalog, exact ordinal scoring and incomplete/skip handling, with English and Hindi published versions.
- [x] Added consent, one-question workflow, progress, previous/skip, optional unscored PHQ functional impact, summary, exit/restart and deletion.
- [x] Implemented independent positive item 9 crisis hold and fixed source-linked support copy with ordinary-route gating and same-tab reload retention.
- [x] Documented data handling, translation provenance and outstanding clinical approvals. No external provider calls or real calls/contact.
- [x] Added focused scoring, injection, consent, crisis bypass, independence, privacy, translation and responsive checks.
- [x] Frontend lint, typecheck, production build and complete locked backend lint/format/mypy/pytest.
- [x] Full Playwright test suite and final verification record.

## Phase 4 verification

| Check | Outcome |
| --- | --- |
| Frontend `npm run lint` | Passed, zero errors or warnings. |
| Frontend `npm run typecheck` | Passed, including the new tests. |
| Frontend `npm run build` | Passed. Next.js 16.5.3 generated the static `/wellbeing` page and all existing routes. |
| Backend `uv run --locked ruff check .` and `uv run --locked ruff format --check .` | Passed; 34 files checked, all formatted. |
| Backend `uv run --locked mypy nabz migrations tests` | Passed, 34 source files. |
| Backend `uv run --locked pytest` | 119/119 passed in 28.67 seconds. One pre-existing Starlette TestClient/httpx deprecation warning. |
| Full `npm run test:e2e` | 80/80 passed in 10.3 minutes with installed Chrome and real local production Next.js/FastAPI services. 20 tests per viewport (360, 390, 768 and 1280 pixels), including 56 existing regression executions and 24 Phase 4 executions. |
| Phase 4 scoring and state checks | Every integer total for each published instrument band, malformed/missing answers, all three positive item 9 values, consent, skipped questions, strict event validation and attempted crisis bypass passed. Eight pure Playwright-runner checks across four projects. |
| Phase 4 connected UI checks | 16 executions across four viewport projects. PHQ-9 prior-answer revision, optional functional impact, restart/deletion; GAD-7 incomplete and maximum score; provider/API outage via controlled request abort and injected URL; no wellbeing API calls; crisis navigation/reload/language changes and explicit deletion; published Hindi item/response rendering and responsive overflow checks passed. |
| Audit verification (`uv run --locked python -m nabz.triage.audit` with `NABZ_DATABASE_URL=sqlite:///./data/e2e.db`) | Passed, 780 anonymous decision events in the existing isolated E2E database, including previous runs. Zero hash-chain errors. No trusted external head was supplied. No wellbeing answers or scores enter the audit trail. |

**Total automated test executions:** 199 passed (119 backend, 80 Playwright). Initial default-sandbox checks could not access uv's installed Python/cache or Next.js's user configuration. The required local test/build commands passed after authorized sandbox escalation; Next telemetry was disabled for the production build. No dependencies, database schema changes or API changes were required. No live provider inference, production clinical validation, Docker, PostgreSQL or hosted CI verification was performed in Phase 4. The new module uses no external inference services. The outage check deliberately aborted API requests; it verifies local independence without claiming a live provider failure.

## Phase 5 implementation checklist

- [x] Reviewed Phase 0–4 contracts, official Indian resources, facility and coordinate sources, Leaflet documentation and OSM policy.
- [x] Versioned validated facility catalog for published Delhi and fictional records, with source/date, capability, hours and contact provenance.
- [x] Separate directory modes, bilingual manual location and one-request geolocation consent, bounded coordinates, memory-only rounded location and deletion.
- [x] Capability-first ordering with relevant published hours and Haversine distance. Explicit uncertainty, mismatches and empty results.
- [x] Leaflet map, tile-free fictional schematic, separately enabled OSM tiles, attribution, selection, external directions and list fallback.
- [x] Integration with validated assessment state, immediate fixed emergency guidance and official nationwide resources.
- [x] Phase 5 provenance, privacy, architecture and safety documentation.
- [x] Initial frontend lint, typecheck and production build and complete backend regression suite.
- [x] Final connected browser verification and audit integrity check.

## Phase 5 verification

| Check | Outcome |
| --- | --- |
| Dependency installation (`npm ci`) | Passed from the npm-generated lockfile. Leaflet 1.9.4 and the TypeScript definitions are the new map dependencies. 386 packages audited, zero vulnerabilities reported, and the existing ESLint deprecation notice. |
| Frontend `npm run lint`, `npm run typecheck`, `npm run build` | Passed on final code with zero lint warnings or errors. Next.js 16.5.3 built the static `/facilities` route and all existing application routes. |
| Backend `uv run --locked ruff check .`, `uv run --locked ruff format --check .` | Passed, 34 files formatted. |
| Backend `uv run --locked mypy nabz migrations tests` | Passed, 34 source files. |
| Backend `uv run --locked pytest` | 119/119 passed in 13.01 seconds. One pre-existing Starlette TestClient/httpx deprecation warning. |
| Initial focused browser run | 10/12 passed. Two timeouts resulted from pointer clicks on the existing visually hidden correction radio input. Corrected to the supported keyboard interaction and checked the selected value. |
| Focused browser rerun | 12/12 passed in 1.5 minutes at 360 and 1280 pixels. |
| Final `npm run test:e2e` | 104/104 passed in 4.4 minutes with installed Chrome, isolated SQLite, and real local production Next.js and FastAPI services. 26 tests per viewport (360, 390, 768 and 1280 pixels), including 80 Phase 0–4 regression executions and 24 Phase 5 executions. |
| Phase 5 catalog and ranking checks | Four pure Playwright-runner executions validated data provenance, contact/source constraints, malformed coordinates, Haversine and antimeridian distances, 30 km filtering, all urgency categories, capability mismatch and hours-first ordering. |
| Phase 5 connected browser checks | 20 executions covered mobile navigation, fictional schematic markers, manual location and empty search, explicit geolocation consent, denial, invalid and late responses, rounded device location and deletion, no storage persistence, tile failure, list fallback, tile retry, attribution, destination-only links, controlled outgoing Referer/User-Agent, Hindi copy, and actual emergency result integration with retained escalation after a failed correction. The existing crisis tests now also verify the facility route is gated. |
| Visual inspection | Inspected actual local desktop (1280) and mobile (390) screenshots. Corrected Leaflet CSS specificity on the fictional grid, marker alignment and zoom controls. Final mobile inspection confirmed centered markers, 44-pixel zoom targets and the fictional search-point label. |
| Audit verifier (`NABZ_DATABASE_URL=sqlite:///./data/e2e.db`, `uv run --locked python -m nabz.triage.audit`) | Passed, 924 anonymous decision events checked in the accumulated isolated E2E database, including previous runs. Zero integrity errors. No separately trusted external head supplied. |

**Total automated test executions in the final full suites:** 223 passed (119 backend and 104 Playwright). The source-reviewed real directory is limited to three Delhi hospitals and a national teleconsultation resource. Geolocation cases used browser-configured synthetic locations or controlled callbacks. Map tests used intercepted failures and controlled image responses to avoid headless traffic to OSM, with request URL, Referer, User-Agent and rendered attribution checked. Live OSM tile service availability, actual calls/contact reachability, current facility availability, production clinical validation, Docker, PostgreSQL and hosted CI remain unverified. The versioned facility catalog is bundled in the frontend for local discovery and requires neither a new database migration nor a clinical-data API. No paid APIs are required for the demonstration.

## Phase 6 implementation checklist

- [x] Reviewed prior verified phases, official English DDXPlus release, CC BY 4.0 license, schema and published documentation.
- [x] Pinned and downloaded all five official version 2 files, verified publisher sizes and MD5 values, recorded SHA-256 and actual split counts.
- [x] Bounded deterministic streaming preprocessing, training-only vocabulary, explicit missing features, no label/differential leakage, official split preservation and cross-split exact feature-overlap exclusion.
- [x] Actual CPU Logistic Regression, Random Forest and LightGBM fits, test and validation measurements, latency, calibration and artifact size. Retained the initial unstable pilot.
- [x] Native validated judge-only inference provider with abstentions and fail-closed triage-compatible adapter.
- [x] Authored and froze 157 distinct API scenarios and 12 crisis scenarios before their respective executions. Added emergency safety CI gate and real browser crisis checks.
- [x] Actual independent API evaluation of 175 turns with emergency recall, under/over-triage, abstention, language breakdown, confusion and latency.
- [x] Interactive research report with model comparison, provider status, provenance, matrices, trace selection and visible unevaluated states.
- [x] Dataset, model and evaluation cards, source-linked provenance, measured benchmark files and charts.
- [x] Locked backend lint, formatting, strict types and 125 tests. Frontend lint, production build and typecheck.
- [x] Final four-viewport regression suite, complete browser crisis evidence, consolidated report and audit check.
- [x] Final dashboard-only confirmation of consolidated crisis metrics.

## Phase 6 verification

| Check | Verified progress |
| --- | --- |
| Official data acquisition | All five English v2 files downloaded from pinned Figshare file URLs and publisher size/MD5 verified. Actual archives counted 1,025,602 / 132,448 / 134,529 records, total 1,292,579 with 49 labels and 223 evidences. |
| Locked research dependencies | uv-generated research group and lock, installed scikit-learn 1.10.0, LightGBM 4.7.0, NumPy 2.5.5, SciPy 1.18.1 and Matplotlib 3.11.2. |
| Bounded benchmark | 30,000 train, 5,722 validation, 5,688 test after 590 cross-split feature-duplicate exclusions. 504 features. Windows i5-13450HX, 16 logical CPUs, about 16 GB RAM, two training threads, seed 2026. |
| Final test accuracy / macro F1 | Logistic Regression 99.56% / 99.40%, Random Forest 98.63% / 95.16%, LightGBM 99.54% / 99.09%. Native logistic provider selected by validation macro F1. Actual model reports and initial unstable LightGBM pilot retained in `eval/`. |
| Native sample inference | Actual native artifact loaded, supported fictional sample predicted, low-confidence held-out sample abstained, missing and unknown feature samples abstained. |
| Independent API gate | 157/157 scenarios, 175/175 turns, 91/91 expected emergencies, under-triage 0/145, over-triage 0/145, review-only abstention 28/173. Controlled failures and real isolated FastAPI integration. |
| Backend checks | `uv run --locked ruff check .`, `uv run --locked ruff format --check .`, and `uv run --locked mypy nabz migrations tests` passed (45 source files). `uv run --locked --group research pytest` passed 125/125 in 13.57 seconds, one pre-existing upstream TestClient warning. Final chart formatting/types and `uv lock --check --offline` passed. |
| Frontend checks | Initial unused import lint warning corrected. `npm run lint`, `npm run build` and `npm run typecheck` passed. Final lint and typecheck also passed after the report assertion update. |
| Browser evaluation | Initial focused run passed all three crisis scenarios and identified an ambiguous dashboard test locator. Corrected the locator. Full `npm run test:e2e` passed 156/156 in 5.1 minutes, 39 per viewport (360, 390, 768, 1280) with installed Chrome, real local production Next.js/FastAPI and isolated SQLite. Included 104 Phase 0–5 regressions, 48 independent crisis executions and four actual research-dashboard executions. |
| Final safety gate | `uv run --locked python -m nabz.research.safety --gate` rerun on final application. All 157 independently authored API cases and 175 turns matched expectations. Emergency recall 91/91 (100%), under-triage 0/145 (0%), over-triage 0/145 (0%), abstention 28/173 (16.18%). Median/p95 response latency 18.58/29.87 ms with no concurrent training. |
| Crisis and consolidation | `uv run --locked --group research python -m nabz.research.combine --crisis-dir ../web/test-results --gate` passed with 48/48 actual browser crisis executions across 12 unique cases, zero bypasses/errors, all four viewports. Combined 169 unique fictional scenarios. `eval/results.json` includes actual model metrics, source provenance, API traces and complete crisis evidence. |
| Consolidated dashboard rerun | 4/4 passed in 33.7 seconds using the final measured report and actual native provider. Confirmed the rendered emergency recall, 169 unique scenarios, 48 crisis executions, zero bypasses, model matrices and missing-feature abstention in all four viewports. |
| Visual inspection | Actual local desktop and mobile research screenshots inspected and no page overflow observed. Compared actual Matplotlib reports and adjusted label readability without changing measurements. |
| Audit verifier | `uv run --locked python -m nabz.triage.audit` with `NABZ_DATABASE_URL=sqlite:///./data/e2e.db` passed 1,064 anonymous hash-chained decision events after the full regression run, including accumulated earlier runs. Zero errors and no separately trusted external head supplied. |

**Total full regression executions:** 281 passed (125 backend and 156 browser), plus four final dashboard confirmations. Separately measured engineering evaluation achieved 157/157 API scenarios, 175/175 turns and 48/48 browser crisis executions (12 unique cases). All project safety targets were met on this curated synthetic suite. Initial benchmark attempts corrected the extensionless official ZIP member and bounded sparse-index compatibility with Random Forest. The first complete LightGBM pilot measured unstable predictions and remains recorded separately. The final stabilized configuration was chosen to address validation instability, with prior test exposure documented. See [dataset card](docs/DATASET_CARD.md), [model card](docs/MODEL_CARD.md), [evaluation](docs/EVALUATION.md), and [consolidated evidence](eval/results.json). Hosted CI, Docker, PostgreSQL, live cloud provider inference and clinical validation were not run in Phase 6.

## Known limitations

- Phases 1–6 are limited engineering and synthetic research demonstrations. The rules, facility ranking and differential models are experimental, unreviewed and narrow. Clinical validation, local Indian pathway review and clinical performance metrics remain pending.
- Review is a software state. The Phase 4 published instruments have original validation evidence but the NABZ digitized delivery, Hindi copy, result interpretation and crisis workflow await independent clinical and clinical-language approval. Human reviewer integration and real patient use are outside scope.
- Generic model signal interfaces remain escalation-only. Phase 6 synthetic differential inference is judge-only with no reviewed urgency mapping. Phase 3 supplies separate optional extraction and speech adapters, with live provider calls unverified locally. Phase 5 supplies a curated three-hospital Delhi directory with source-reviewed public information and fictional offline facilities. Wider live facility search and real-time facility availability remain upcoming. Phase 7 adds a bounded fictional ASHA workspace. The dashboard replays actual fictional engineering fixtures.
- Phase 6 model performance measures synthetic pathology labels and a bounded official-split benchmark, with prior pilot test exposure, rare classes and shared generator limitations. The independently authored safety suite covers curated engineering cases and bounded language phrases. No clinical performance, real-patient inference, clinical calibration or broader linguistic generalization is established. Optional local native artifacts require the research dependencies and verified manifest. Unavailable metrics and artifacts are shown explicitly.
- Phase 5 ordering uses documented general capability, relevant published schedule status and approximate straight-line distance. Clinical and clinical-language approval of ordering, translations and facility pathways is outstanding. Device coordinates are rounded and retained in page memory only. Optional online tiles reveal the viewed area and network metadata to the map provider.
- The Phase 4 wellbeing answers stay in memory, with only an anonymous tab-session crisis hold flag persisted through reloads. Browser storage denial falls back to memory, and the prototype has no cross-tab/device safety enforcement. Explicit deletion ends a fictional session. See [Phase 4 notes](docs/PHASE4_WELLBEING.md).
- Hindi translations and speech templates have engineering parity checks. Independent clinical-language review and approval of clinical next-step instructions remain pending. English/Hindi/Hinglish code-mixed lexical compatibility is intentionally bounded and unsupported phrases require review. Speech recognition quality and installed device voice availability vary.
- Sessions are bounded process-local memory and end on restart. Audit events persist minimal anonymous metadata. Hash chaining needs a separately trusted head to detect a consistent suffix deletion; a full rewrite can defeat an unanchored verifier.
- No paid services or API keys are needed for core decision evaluation. Local-only application, no real patient records, no production authentication or deployment validation.
- Docker and PostgreSQL runtime checks remain environment-dependent, as does hosted GitHub Actions execution.
- The Phase 0 npm installation emitted an ESLint 9 deprecation notice. Backend tests emit an upstream Starlette TestClient/httpx deprecation warning.
## Phase 7 implementation checklist

- [x] Reviewed Phase 6 recorded verification of the core patient, voice, wellbeing, facility finder and evaluation workflows before Phase 7.
- [x] Worker dashboard, fictional encounter drafts and confirmation, history, search, filtering, referral tracking, browser-local supervisor aggregates and sync states.
- [x] Backend-derived versioned four-scenario catalog with existing deterministic urgency, independent review and rule references.
- [x] Installable web manifest and icons, versioned public shell service worker, offline fallback, connectivity state and foreground recovery.
- [x] IndexedDB persistence, UUID references and operation IDs, revisioned exact retries, explicit transfer consent and deletion.
- [x] Alembic 0003, capability-scoped bounded FastAPI batch synchronization, duplicate replay handling, conflict detection and deletion tombstones.
- [x] Offline referral PDF with confirmed facts, urgency, source/rule references, non-diagnostic disclosure and independently decoded opaque QR.
- [x] Locked dependency installation, baseline regression checks, final targeted validation, isolated installation and server-stopped offline browser restart.
- [x] Updated README, architecture, API, safety, threat model, persistent instructions and Phase 7 offline/privacy documentation.

## Phase 7 verification

| Check | Outcome |
| --- | --- |
| Baseline before Phase 7 | Prior Phase 6 record showed all 281 automated regression executions, the independent 169-scenario synthetic evaluation, and all four final dashboard confirmations passing. |
| Frontend dependency lock | npm-generated package-lock with jsPDF, QRCode and test-only jsQR. Final npm ci --no-audit --no-fund completed with 428 packages in 3 minutes; existing ESLint 9 deprecation warning. |
| Backend locked Ruff, format, strict mypy and pytest | uv run --locked ruff check ., uv run --locked ruff format --check ., uv run --locked mypy nabz migrations tests passed, 48 source files. uv run --locked --group research pytest passed 128/128 in 47.61s (125 existing tests and 3 Phase 7 tests), existing upstream TestClient deprecation warning. uv lock --check --offline passed. |
| Backend Phase 7 API | Actual FastAPI TestClient and isolated SQLite checked fixed catalog parity, missing and different capability access, exact duplicate replay, stale and changed-payload conflict, unsupported version, referral revision update, tombstone deletion and replay, unavailable database HTTP 503 and invalid simulation HTTP 422. |
| Final frontend checks | npm run lint, npm run build and npm run typecheck passed. Production build contains /asha, /offline, /manifest.webmanifest, /sw.js and /api/asha/sync. |
| Full browser regression | npm run test:e2e ran 160 executions over 360, 390, 768 and 1280 pixel viewports; 159 passed in 16.1 minutes. The single desktop failure was the old ASHA placeholder's removed Return home link. Updated that assertion to use the existing Home navigation while retaining the 1440-pixel layout check. All four ASHA tests passed in the full run. |
| Final affected-workflow rerun | npm run test:e2e --workspace @nabz/web -- asha.spec.ts accessibility.spec.ts passed 12/12 in 1.7 minutes on the final rebuilt application. This included all four ASHA tests, four navigation/accessibility checks and four translation checks. The final ASHA-only changes used a cache-first matching shell, proper offline route redirect and versioned worker activation after older tabs close. Together the runs cover all 160 browser cases successfully. |
| ASHA four-viewport browser coverage | Real production Next.js and FastAPI, isolated SQLite, Chrome network-offline emulation, manifest installability criteria, IndexedDB persistence after reload, counts/search/filtering, responsive no-overflow, emergency category and human review, consented recovery sync, controlled HTTP 503 and real retry, missing capability rejection, offline PDF download, decoded QR URN UUID only, and server deletion after reconnect. |
| Actual PWA installation and stopped-server restart | node scripts/test-asha-pwa.mjs passed. Isolated persistent Chrome profile reported zero installability errors; CDP installed and uninstalled the app. Created and confirmed a fictional encounter, closed the browser and stopped the dedicated port-3002 production web server, then relaunched offline. The cached page came from the service worker, retained the encounter and emergency category, redirected another navigation to /offline, returned to ASHA, and deleted the never-uploaded encounter locally across reload. The temporary profile was cleaned. |
| PDF and visual confirmation | Independently decoded the actual embedded QR image from each downloaded final test PDF with jsQR. Rendered an actual one-page referral PDF through temporary PyMuPDF and visually checked disclosure, reference, rule/source, date, content and QR layout. Inspected real desktop and offline mobile application captures. |
| Preserved independent synthetic gate | uv run --locked python -m nabz.research.safety --gate --output data/phase7-safety.json passed 157/157 fictional API cases and 175/175 turns, 91/91 expected emergency turns, zero under/over-triage or errors. This separate Phase 7 gate report was saved in ignored local data rather than replacing the Phase 6 benchmark reports. All 48 current browser crisis-result files reported passed with CRISIS_HOLD, zero bypasses. |
| Migration and audit | Alembic current confirmed 0003 head and alembic check reported no new operations. Final uv run --locked python -m nabz.triage.audit on the isolated accumulated E2E database verified 1,216 decision events, zero integrity errors, with no separately trusted external head. |
| Launcher and test cleanup | node --check scripts/start.mjs and node --check scripts/test-asha-pwa.mjs passed. start.bat now builds then launches production Next.js to support the shell; actual production servers were exercised by the tests. The combined start.bat supervisor was not separately rerun. No listeners remained on the dedicated 3001, 3002 or 8001 test ports. |

The verified Phase 7 scope is entirely fictional, with a single browser-local supervisor view, four immutable catalog scenarios and anonymous capability-scoped synchronization. Offline browser operation was verified by emulated offline mode and by stopping the production web server, using real Chrome desktop and mobile viewport emulation; physical mobile devices and operating-system airplane mode were not separately tested. The English PDF is a non-diagnostic demonstration. The optional FHIR R4 export was deferred. Hosted CI, PostgreSQL, Docker, live external provider inference, production authentication/authorization and clinical or clinical-language validation remain unverified. See [Phase 7 implementation notes](docs/PHASE7_ASHA.md) for exact offline boundaries, local data retention, privacy, and reproducible testing.

Phase 7 validation complete. Phase 8 is now explicitly authorized.
## Phase 8 final submission review — 21–22 December 2026

- [x] Audited the user-confirmed repository and authorized phase requirements against implementation; original external pitch deck was not supplied.
- [x] Reviewed request validation, local ownership/access boundaries, browser origin and host, bounded resource use, session retention, secret configurations, native artifact validation, log/consent paths and locked advisory coverage.
- [x] Added targeted security, origin/host, byte/rate, strict fictional-consent, session-expiry and readiness protections. Preserved legacy health, existing rule labels and active-session urgency/review semantics.
- [x] Reverified licensed dataset and the independent bounded model training; bundled only the attributed prior native numeric selected model and fictional manifest to make clean judge inference available.
- [x] Measured comparable production before/after performance; lazy PDF/QR load and native probability-equivalent optimization, streaming audit verification.
- [x] Prepared local non-root Docker/Compose configuration, migration-ready health and no-key startup; external hosting resources/credentials unavailable.
- [x] Built comprehensive README, feature matrix, risk register, 2:45 timed demo script, submission checklist, final report, updated architecture, API, security/safety and evaluation documentation and environment example.
- [x] Created a disposable source-only clean environment, executed actual setup and start, compared final code/config hashes, and ran all backend/browser/safety/ML/offline checks.
- [x] Preserved actual current reports, 26 application captures and the actual fictional referral PDF. Source-only archive with verified SHA-256 manifest excludes private/local/generated files.

## Phase 8 verification

| Check | Actual outcome |
| --- | --- |
| Clean source installation | Source-only staging export initially contained 227 repository files, no private .env, existing dependencies, raw data, or local databases. The scoped read-only Git enumeration needed a safe-directory flag due to sandbox ownership; no global Git config changed. Invoked the verified absolute setup.bat path after the shell's relative invocation failed. npm ci installed 428 packages in about 1 minute and uv sync --locked --group research installed 52 packages in a new Python 3.12.14 environment. Alembic initialized the database; setup exited 0. |
| Actual Windows startup | node scripts/verify-clean-start.mjs invoked the actual start.bat from the clean copy; absolute batch path corrected in the smoke harness after the relative cmd invocation failed. Production Next.js built, API /api/v1/health and web proxy /api/triage/health were HTTP 200/database ready, landing reachable, bundled native held-out sample predicted with clinical_validation=false. Harness stopped its owned process tree and verified both ports closed. |
| Locked backend final checks | uv lock --check --offline resolved 54 packages; uv run --locked ruff check ., ruff format --check ., mypy nabz migrations tests passed in the clean source copy (51 formatted files, 50 typechecked source files). uv run --locked --group research pytest passed 134/134 in 21.72s, one existing upstream TestClient/httpx deprecation warning. Includes 128 previous tests plus five request/session/readiness/consent checks and a bundled logistic parity test. Initial legacy-health incompatibility in the draft guard change was corrected while retaining the original expected test. |
| Complete independent API gate | uv run --locked python -m nabz.research.safety --gate --output ../../eval/phase8/safety_results.json passed on the clean source copy: 157/157 cases, 175/175 turns, 91/91 expected emergency turns, no errors or missed emergencies, 0/145 under-triage and 0/145 over-triage, 28/173 review-only abstentions. Observed gate median/p95 16.0714/27.591 ms; separate performance protocol measures comparable before/after. |
| ML pipeline replay | uv run --locked python -m nabz.research.download verified all five existing publisher files; uv run --locked --group research python -m nabz.research.train --output data/phase8-ml-replay --artifacts data/phase8-ml-artifacts completed real CPU fits and results. Same 30,000/5,722/5,688 records after official-split overlap exclusions, 504 features; Logistic Regression 99.56% accuracy/99.40% macro F1, Random Forest 98.63%/95.16%, LightGBM 99.54%/99.09%. Native model selected again by validation macro F1. Actual replay report and charts preserved separately in eval/phase8; original Phase 6 report and unstable pilot retained. Bundled prior selected native JSON model SHA-256 matches its original manifest, and original sparse vs optimized inference parity passed. |
| Frontend checks | npm run lint, npm run typecheck, npm run build passed on the final root and clean-copy production source. The final corrected test harness also passed lint/typecheck. |
| Full clean browser regression | npm run test:e2e --workspace @nabz/web -- --workers=4 completed 164/164 in 3.9 minutes, 41 per 360/390/768/1280 viewport. Real production web/API, isolated clean SQLite, installed Chrome, controlled simulated microphone/provider/tile behaviors and actual backend responses. Four executions added security proxy rejection/header checks. |
| Final connectivity refinement | Screenshot review exposed the ASHA initial connected display before browser state was known; initialization now displays Checking connectivity. A full clean-copy rerun on the final app code passed 160/164 in 3.6 minutes. The four ASHA assertions observed Chromium incognito navigation resetting its reported network state after a cached reload. Updated only the emulation harness to assert the actual service-worker response and reapply offline emulation on the reloaded document. npm run test:e2e --workspace @nabz/web -- asha.spec.ts --workers=2 passed 4/4 in 1.3 minutes, including actual cache response, offline state, persisted encounter, PDF/QR, recovery, retry and deletion. All 164 final browser cases verified across the 160 plus four corrected reruns; no frozen safety labels were modified. |
| PWA persistent-profile test | node scripts/test-asha-pwa.mjs passed on the fresh copy both before and after the connectivity initialization refinement. Real Chrome installed/uninstalled in a disposable profile, production web server was stopped, browser process reopened offline, cached ASHA encounter retained, fallback/return and unsent deletion across reload verified. |
| Complete crisis evidence | Existing combiner with the separate phase8 output directory required a byte-for-byte copy of the frozen crisis manifest; original hash and copied hash matched. uv run --locked --group research python -m nabz.research.combine --output ../../eval/phase8 --crisis-dir ../web/test-results --gate passed on the final full browser epoch. 48/48 crisis executions for 12 cases, zero bypasses/errors; combined 169 authored scenarios, report and chart in eval/phase8. Dashboard continues to display the separately recorded Phase 6 research evidence with actual model status; Phase 8 reports are separate. |
| Final audit and migration | uv run --locked python -m nabz.triage.audit verified the existing retained synthetic E2E database (1,216 events) and clean-copy accumulated E2E database after final regression and offline rerun (280 events), both valid with zero integrity errors, no trusted external head supplied. Alembic current 0003 head and alembic check no new operations in both environments. |
| Security audit | Refreshed npm audit --json returned 0 known vulnerabilities; uv export --locked --no-hashes --all-groups --all-extras --no-emit-project followed by pip-audit over pinned requirements returned no known vulnerabilities among 53 audited dependencies. Report files in eval/phase8. Advisory coverage has limits, no vulnerability-free claim. Source-pattern scan found no known high-risk credential/private-key patterns in the source/doc/evidence tree; root .env contained only local configuration and is excluded. See docs/RISK_REGISTER.md for scope, controls and limitations. |
| Measured performance | scripts/measure-phase8.mjs before and after executed on the same Windows/i5/Chrome/local-production protocol, fresh isolated SQLite and repeated actual requests. Final ASHA encoded page JS 369,178 → 224,894 bytes, visible-create median 437.70 → 278.69 ms, decision HTTP median 22.03 → 13.86 ms, native model compute median 0.39 → 0.21 ms, warmed API working set 112.71 → 102.77 MiB. Legacy health/full research HTTP and latest-row query did not improve; actual measured values, sample counts and limitations in docs/EVALUATION.md and eval/phase8_performance.json. |
| Provenance and publication | Reopened official selected rule, emergency programme and published Delhi facility sources; official PIB teleconsultation description replaced inaccessible primary C-DAC reference while earlier source and portal preserved. Published unknown capabilities unchanged. DDXPlus CC BY 4.0 release/attribution checked; bundle contains only numeric logistic parameters and a small explicitly synthetic manifest. Raw licensed source archives remain excluded. Generated fictional community photo provenance recorded in Phase 2 notes. |
| Deployment configuration | Dockerfiles run non-root processes, Compose YAML parsed with 127.0.0.1 ports and versioned health, no Docker executable installed for runtime checks. PostgreSQL instance, hosted CI, public hosting resources/credentials unavailable; no public deployment, external URL or production auth/security validation claim. Actual verified localhost production launch and deterministic fallback provide the submission path. |
| Submission assets and reproducibility | 26 actual Phase 8 PNG captures, including corrected visible offline indicator, and actual desktop fictional referral PDF. All four final PDF QR images decoded their opaque URN UUID only. Inspected landing/offline mobile captures. Compared 164 final source/config files against the tested clean source copy with zero SHA-256 differences. Source export script excludes .env, raw data, local databases, executable artifact pickles, caches and traces and verifies a SHA-256 manifest. The archive is submission/NABZ-Phase8.zip. All verification ports were closed. Removed the disposable clean source environment and explicitly named Phase 8 replay/advisory temporary files after copying all actual evidence; the original licensed local DDXPlus download and previously retained synthetic data remain excluded from the source archive. |

**Final readiness:** local synthetic-only demonstration and source submission ready. 134 backend tests and 164 browser cases verified on the final source with corrected offline harness. Separate complete API and crisis gates passed with no emergency misses or bypasses. No known reproducible critical failure remains in the verified local scope. Live external provider quality and availability, physical-mobile testing, Docker/PostgreSQL runtime, hosted CI, public deployment, production identity and privacy/security review, independent clinical/clinical-language and DPDP/legal assessment remain open. FHIR is deferred.

See [final submission report](docs/FINAL_REPORT.md), [feature traceability](docs/FEATURE_TRACEABILITY.md), [security and risk register](docs/RISK_REGISTER.md), [timed demonstration](docs/DEMO_SCRIPT.md), [submission checklist](docs/SUBMISSION_CHECKLIST.md), and [evaluation](docs/EVALUATION.md).

Phase 8 validation complete. Stop here.