<div align="center">

# NABZ
### Voice-first healthcare assistance research prototype
**SnowCode 2026 · AI for Healthcare · Team Nova**

<img src="docs/screenshots/phase8/desktop-1280-landing.png" alt="Actual NABZ landing page with the assessment and community health features" width="900"/>

**Fictional demonstrations only. NABZ has no clinical validation.**

</div>

## Problem and solution

People in underserved communities may face language barriers, intermittent connectivity and uncertainty about available healthcare services. NABZ demonstrates a mobile-first workflow that makes structured symptom reporting, transparent experimental safety escalation, wellbeing screening and facility discovery easier to explore in a controlled fictional environment.

NABZ uses a deterministic safety engine with independent human review, source-linked explanations and a separate language-assistance layer. Optional AI providers assist with extraction and speech. A separate research dashboard displays measured synthetic model results. The ASHA workspace demonstrates offline fictional encounters, referral slips and synchronization.

## Implemented features

| Feature | Demonstration |
| --- | --- |
| Patient assessment | Guided and constrained text input in English and Hindi, symptom confirmation, follow-up questions and corrections. |
| Explainable safety | Four experimental urgency categories, independent review, retained safety escalation, rule matches, sources, audit hash and explicit abstention. |
| Language and voice | Deterministic English/Hindi/Hinglish extraction, editable simulated transcripts, bounded microphone recording, approved spoken templates, optional Gemini, Ollama and Sarvam adapters. |
| Mental wellbeing | Published PHQ-9 and GAD-7 fictional screening, incomplete-score protection, positive-item crisis hold and static source-linked support. |
| Facilities | Fictional offline map/list, curated published Delhi directory, manual or consented approximate location, capability/hours-aware ordering and optional map tiles. |
| Research | Reproducible bounded DDXPlus benchmark, validated native model and judge-only sample inference, uncertainty and abstention. |
| ASHA | Installable offline workspace, four fixed research scenarios, IndexedDB queue, scoped batch sync, referral tracking, PDF/opaque QR export and actual local aggregate counts. |

See [feature traceability](docs/FEATURE_TRACEABILITY.md) for evidence and partial capabilities, and [the final submission report](docs/FINAL_REPORT.md) for actual clean-environment results.

## System architecture

```mermaid
flowchart LR
    B[Responsive browser and PWA] --> W[Next.js same-origin API proxy]
    W --> A[FastAPI validated routes]
    A --> T[Deterministic rules and safety arbitration]
    T --> M[(SQLite audit metadata)]
    A --> X[Optional extraction and approved speech]
    X --> C[Configured local or cloud provider]
    A --> R[Judge-only synthetic model research]
    A --> S[(Scoped fictional ASHA sync records)]
    B --> I[(IndexedDB fictional encounters)]
    B --> P[Browser-only wellbeing and facility modules]
    B --> Q[Offline PDF and opaque QR]
```

Urgency arbitration is deterministic and independent of the extraction and research models. See [architecture](docs/ARCHITECTURE.md), [API contracts](docs/API.md), [safety case](docs/SAFETY_CASE.md) and [risk register](docs/RISK_REGISTER.md).

## Technology stack

| Layer | Technology |
| --- | --- |
| Web | Next.js, React, strict TypeScript, Tailwind CSS, Zod, accessible responsive components |
| API | Python 3.12, FastAPI, Pydantic, HTTPX |
| Database | SQLite, SQLAlchemy, Alembic; PostgreSQL driver optional |
| Research | NumPy, SciPy, scikit-learn, LightGBM, Matplotlib |
| Offline | Service worker, Web App Manifest, IndexedDB, Leaflet, jsPDF, QRCode |
| Quality | Locked npm and uv dependencies, Ruff, mypy, pytest, ESLint, TypeScript, Playwright, GitHub Actions configuration |

## Screenshots

Actual validated application captures from the Phase 8 review. All encounter information is fictional.

| Patient assessment and safety trace | Evaluation dashboard |
| --- | --- |
| <img src="docs/screenshots/phase8/desktop-1280-emergency-result.png" alt="Actual emergency demonstration with rule trace" width="450"/> | <img src="docs/screenshots/phase8/desktop-1280-research-dashboard.png" alt="Actual measured research dashboard" width="450"/> |

| Offline ASHA workspace | Hindi crisis hold |
| --- | --- |
| <img src="docs/screenshots/phase8/mobile-390-asha-offline.png" alt="Actual offline ASHA encounter" width="290"/> | <img src="docs/screenshots/phase8/mobile-390-crisis-hindi.png" alt="Actual fixed Hindi support screen" width="290"/> |

[Healthcare facility finder](docs/screenshots/phase8/desktop-1280-facilities.png) · [Mobile landing](docs/screenshots/phase8/mobile-390-landing.png) · [Actual fictional referral PDF](docs/screenshots/phase8/referral-sample.pdf)

## Windows quick start

Install Node.js 22 or newer with npm, Git, and [uv](https://docs.astral.sh/uv/getting-started/installation/). From the repository root in Command Prompt:

```bat
setup.bat
start.bat
```

In PowerShell, use `.\setup.bat` and `.\start.bat`. Setup copies the safe .env.example when .env is absent, installs the locked web and Python research dependencies, and runs Alembic migrations. Start builds and serves the production frontend and local API. The bundled checksum-verified native numeric logistic artifact is available for judge research without redownloading the source dataset. No paid API or credentials are required. Ctrl+C stops the foreground services.

| Route | Address |
| --- | --- |
| Landing | http://127.0.0.1:3000 |
| Assessment | http://127.0.0.1:3000/assessment |
| Wellbeing | http://127.0.0.1:3000/wellbeing |
| Facilities | http://127.0.0.1:3000/facilities |
| ASHA | http://127.0.0.1:3000/asha |
| Judge dashboard | http://127.0.0.1:3000/dashboard |
| API docs | http://127.0.0.1:8000/docs |
| Full database readiness | http://127.0.0.1:8000/api/v1/health |
| Legacy health | http://127.0.0.1:8000/health |

### Manual setup and production startup

Create `.env` from `.env.example` if desired. In separate terminals:

```sh
cd apps/api
uv sync --locked --group research
uv run --locked --group research alembic upgrade head
uv run --locked --group research uvicorn nabz.main:app --host 127.0.0.1 --port 8000
```

```sh
npm ci
npm run build
npm run start --workspace @nabz/web -- --hostname 127.0.0.1 --port 3000
```

Use `npm.cmd` in PowerShell if the script execution policy blocks npm.ps1. During development, `npm run dev` is available; the PWA precache requires the production build. Open ASHA once with the local web server running and wait for **Offline shell ready** before disconnecting. The complete [offline feature boundary](docs/PHASE7_ASHA.md) distinguishes offline functions from local API and internet-dependent features.

### Local Docker configuration

```sh
docker compose up --build
docker compose down
```

Compose publishes only loopback ports, initializes migrations, retains fictional SQLite metadata in a named volume and runs application processes as non-root users. The API health check tests the complete schema. Docker runtime availability and external deployment are recorded in [BUILD_STATUS.md](BUILD_STATUS.md).

## API and optional provider configuration

Copy the example file; keep any real credentials in the backend environment and never include a private .env in a submission. Defaults work with no credentials.

| Variable | Default / purpose |
| --- | --- |
| NABZ_DATABASE_URL | sqlite:///./data/nabz.db; relative to apps/api |
| NABZ_BACKEND_URL | http://127.0.0.1:8000; server-side Next.js upstream only |
| NABZ_AI_PROVIDER | deterministic; optional gemini or ollama |
| NABZ_GEMINI_API_KEY / NABZ_GEMINI_MODEL | empty key / configured structured-output model |
| NABZ_OLLAMA_URL / NABZ_OLLAMA_MODEL | http://127.0.0.1:11434 / gemma3:4b; local-only endpoint |
| NABZ_SPEECH_PROVIDER / NABZ_SARVAM_API_KEY | demo / empty key |
| NABZ_PROVIDER_TIMEOUT_SECONDS | 20; bounded provider timeout |

Gemini and Sarvam require internet connectivity and specific transfer consent. Ollama requires an installed model and its configured local service; configure [Ollama local-only mode](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features). Simulated transcripts are labeled, device speech depends on locally installed voices, and the displayed text remains available. Recording is bounded and held in memory.

Database migration 0003 adds the separate fictional ASHA snapshot table. The audit table retains minimal anonymous decision metadata. The synthetic encounter capability is scoped to the local browser workspace. No real patient records belong in this prototype.

## Datasets, source licenses and actual evaluation

DDXPlus English v2, DOI 10.6084/m9.figshare.22687585.v2, is a synthetic dataset by Arsene Fansi Tchango, Rishab Goel, Zhi Wen, Julien Martel and Joumana Ghosn. Its [official release](https://figshare.com/articles/dataset/DDXPlus_Dataset_English_/22687585) states [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). NABZ uses the published splits, checksums, observable features and a training-only feature vocabulary. Raw dataset archives and executable serialized models are excluded from the submission. The bundled native numeric artifact and fictional sample manifest carry [attribution](apps/api/nabz/research/bundled/ATTRIBUTION.md). See the [dataset card](docs/DATASET_CARD.md) and [model card](docs/MODEL_CARD.md).

Published wellbeing instruments, translation provenance and terms are documented in [PHQ-9/GAD-7 notes](docs/PHASE4_WELLBEING.md). Experimental rule sources and published facility references appear in [rule catalog research](docs/TRIAGE_RULES.md) and [facility provenance](docs/PHASE5_FACILITIES.md).

The bounded CPU benchmark used 30,000 training synthetic records, 5,722 validation records and 5,688 test records after 590 cross-split overlap exclusions. The official source counts total 1,292,579 records. The Phase 8 replay reproduced these rounded model scores.

| Model | Test accuracy | Macro F1 |
| --- | ---: | ---: |
| Logistic Regression | 99.56% | 99.40% |
| Random Forest | 98.63% | 95.16% |
| LightGBM | 99.54% | 99.09% |

These are synthetic pathology classification scores. The separate fictional safety gate evaluates 157 authored API cases and 175 turns, with 91/91 expected emergency turns, zero under-/over-triage across 145 urgency-labelled turns, and 28/173 review-only abstentions. The browser crisis suite contains 12 cases × four viewports. See [evaluation methodology and actual results](docs/EVALUATION.md) and [final verification record](BUILD_STATUS.md) for the Phase 8 reruns, exact counts and timing limits. The dashboard shows the recorded Phase 6 research report and actual native sample status; current Phase 8 evidence is preserved separately.

## Demo scenarios and judge demonstration

These are frozen engineering fixtures available in the demonstration catalog and judge replay. Review is an independent flag.

| Fictional scenario | Expected category | Independent review |
| --- | --- | --- |
| emergency-breathing | EMERGENCY | Yes |
| urgent-breathlessness | URGENT | Yes |
| soon-worsening | SOON | No |
| self-care-narrow (fully confirmed synthetic facts) | SELF_CARE | No |
| incomplete-information | Abstain (unclassified) | Yes |

1. Start assessment with fictional-use consent and confirm a supported fictional symptom. Inspect an emergency trace and independent review.
2. Load the labeled transcript sample, edit and confirm the proposed facts, then use the approved read-aloud control if a local voice is available.
3. Show the fictional wellbeing flow and crisis hold, then explicitly end the fictional session.
4. Explore the synthetic facility map and published directory with unknown capabilities visible.
5. Open ASHA, create and confirm a fixed case offline, track the referral and download a PDF. Recover the local connection and explicitly consent to sync.
6. Open the judge dashboard and replay a fictional scenario or run a native research sample.

The timed [2–3 minute judge script](docs/DEMO_SCRIPT.md) gives the actual sequence and setup. [Submission checklist](docs/SUBMISSION_CHECKLIST.md) records the handoff.

## Reproduce the engineering checks

```sh
cd apps/api
uv sync --locked --group research
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked mypy nabz migrations tests
uv run --locked --group research pytest
uv run --locked python -m nabz.research.safety --gate
cd ../..
npm run lint
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright uses real local services on 3001 and 8001, isolated fictional SQLite data, no-key providers and four viewport widths. Set NABZ_PLAYWRIGHT_CHANNEL=chrome to use installed Chrome. The actual persistent-profile install and server-stopped offline restart can be reproduced with `node scripts/test-asha-pwa.mjs` after the production build. See [evaluation](docs/EVALUATION.md) to verify publisher files and retrain the bounded model. `scripts/export_submission.py` creates a source-only export.

## Known limitations and future roadmap

- Clinical effectiveness, clinical validity, clinical-language approval and real-world calibration remain unestablished. No medical diagnosis or treatment is provided.
- Provider adapter contracts are tested against controlled transports; live Gemini, Ollama and Sarvam quality and availability require configured-service verification.
- Facility information is a limited published directory and synthetic map, with unknown real-time availability. Crisis hold scope is the browser tab; production escalation and supervised pathways require review.
- ASHA is a fictional single-browser workspace with anonymous capabilities and minimal tombstones, and the referral PDF is English. Real worker identity, cross-device recovery, approved care pathways and interoperability need separate design and validation.
- Public hosting, production authentication, transport security, data retention, privacy/legal review and independent DPDP assessment remain prerequisites for real-world deployment. No DPDP compliance or ABDM certification is claimed.
- Future work includes clinician-reviewed scenario evaluation, wider language and facility coverage, reviewed ASHA operations, validated interoperable export, and an independently evaluated deployment.

## Team Nova

- **Uday Chahal**
- **Kushagra Chauhan**

SnowCode 2026 · AI for Healthcare
