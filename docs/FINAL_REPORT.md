# Phase 8 final submission report

**Decision: ready for a local, synthetic-only hackathon judge demonstration.** NABZ is a research prototype without clinical validation.

The traceability baseline is the repository and the authorized Phases 0–8, as confirmed by the user. The external original pitch deck was not supplied. [Feature traceability](FEATURE_TRACEABILITY.md) records implemented, partial, planned and blocked capabilities.

## Implemented and verified

- Multilingual structured patient assessment, deterministic urgency, independent human review and the explainable source-linked Safety Trace with audit metadata.
- Deterministic multilingual extraction, bounded voice workflow, clearly labeled simulated transcripts, optional provider adapters and approved speech templates.
- Published fictional mental wellbeing screening, incomplete-score protection and a static latched tab-session crisis workflow.
- Source-linked facility directory, fictional map, explicit location/map consent and network-independent list.
- Reproducible synthetic DDXPlus benchmark, independent safety evaluation, measured research dashboard, bundled checksum-verified native sample inference and abstention.
- Installable offline ASHA workflow, versioned fictional assessments, IndexedDB, consented capability-scoped synchronization, revision/duplicate/conflict handling, local supervisor counts, and English referral PDF with opaque QR.

Phase 8 preserves the frozen safety labels and active-session safety floors, bounds local POSTs, adds origin/host controls and response headers, strictly requires boolean fictional research consent, expires inactive fictional sessions, verifies full versioned readiness and improves initial page/model computation overhead. It retains the original Phase 0 health semantics. See [risks and verified fixes](RISK_REGISTER.md).

## Actual validation

| Item | Observed result |
| --- | --- |
| Clean dependency installation and migration | setup.bat passed in a new source-only temporary copy with no installed dependencies, .env, database or raw data. npm installed 428 packages; uv installed 52 packages using Python 3.12.14 and the lock. |
| Actual Windows startup | start.bat built production, both API and proxy readiness returned 200, landing was reachable and bundled held-out judge sample predicted. The verification harness stopped its owned processes. |
| Backend | 134/134 pytest passed, including unit and integration coverage. Ruff, formatting, strict mypy and lock validation passed. |
| Browser | First clean full run was 164/164. Following the final connection-indicator correction, the full rerun passed 160 unaffected cases; four new offline-status assertions exposed the incognito network-emulation reset after cached navigation. Reapplied the test's emulation, verified the service-worker response and reran all four affected cases, 4/4 passed. All 164 final browser cases are covered by the full and corrected focused reruns, across 360/390/768/1280 viewports. |
| Final frontend | Lint, strict TypeScript typecheck and production build passed. |
| Native PWA | Actual Chrome installation and removal in a disposable profile, web server stopped, cached process restart, offline fallback and local deletion across reload passed also on the final build. |
| Synthetic safety | 157/157 authored cases, 175/175 turns, 91/91 expected emergency decisions, no misses/errors. Under-/over-triage 0/145 each; abstention 28/173. |
| Crisis gate | 48/48 executions of the 12-case frozen manifest across four viewports. Zero bypasses/errors; combiner gate passed. |
| Audit and migration | Clean isolated E2E chain 280 events, existing retained E2E chain 1,216 events, both valid. Alembic 0003 head and no pending schema operations. |
| Dependency advisory check | npm audit reported zero known vulnerabilities. pip-audit reported zero known vulnerabilities for 53 exported locked dependencies including optional extras. The audit is time-limited and does not establish security certification. |
| Code equivalence | 164 source/config files compared against the tested clean copy with zero SHA-256 differences. Test ports 3000, 3001, 3002, 3010, 8000, 8001 and 8010 had no remaining listeners. |

The bounded DDXPlus replay reverified the five official publisher assets, reproduced 30,000 training, 5,722 validation and 5,688 test records after the frozen preprocessing exclusions, and reproduced the following rounded held-out metrics.

| Model | Test accuracy | Macro F1 |
| --- | ---: | ---: |
| Logistic Regression | 99.56% | 99.40% |
| Random Forest | 98.63% | 95.16% |
| LightGBM | 99.54% | 99.09% |

These apply to synthetic pathology classification. The differential sample is judge research only, with no authority over urgency. See [evaluation methodology, separate reports and measurements](EVALUATION.md), [actual Phase 8 model results](../eval/phase8/model_results.json) and [combined final evaluation](../eval/phase8/results.json).

## Performance

The comparable production local measurements recorded ASHA page encoded JS 369,178 → 224,894 bytes (39.1% reduction), visible-create page-ready median 437.70 → 278.69 ms, fictional decision HTTP median 22.03 → 13.86 ms, and native compute median 0.39 → 0.21 ms. The warmed API working-set snapshot decreased from 112.71 to 102.77 MiB. Legacy health and full research-sample HTTP timings increased in the final run; the SQLite latest-row query remained sub-millisecond with a small increase. No throughput or production performance guarantee is made. See [raw actual comparable measurements](../eval/phase8_performance.json) and the limitations in EVALUATION.md.

## Screenshots and sample

[Phase 8 screenshot index](screenshots/phase8/README.md) contains 26 real production-browser captures and an [actual fictional referral PDF](screenshots/phase8/referral-sample.pdf). All four final ASHA PDF image QR payloads were independently decoded as the opaque encounter URN UUID. The final offline mobile capture was made after the asserted emulated offline state and cached navigation.

## Exact local startup

From the repository root in Command Prompt:

```bat
setup.bat
start.bat
```

From PowerShell, use .\setup.bat and .\start.bat. Open http://127.0.0.1:3000 and use [the timed judge script](DEMO_SCRIPT.md). The full source archive is prepared at submission/NABZ-Phase8.zip with a SHA-256 file manifest. It includes the source, locked dependencies, attributed native artifact, demo/evaluation documentation and actual screenshots/evidence. Private environments, local databases, raw dataset archives, test traces, temporary files, caches and executable serialized models are excluded.

## Remaining limitations and submission scope

No public deployment URL exists; no configured hosting resource or deployment credentials were available. Docker and PostgreSQL configs exist, with loopback ports, non-root container processes and versioned readiness; their runtime and hosted CI were not verified locally because the required services/tools were unavailable. Real external provider inference/speech, physical mobile devices, wider live facilities, cross-device crisis protection, production identity and access controls, FHIR/ABDM export, clinical/clinical-language review and independent privacy/legal/DPDP evaluation remain outstanding. The default judge demo uses deterministic and explicitly simulated paths without paid APIs. No critical reproducible functional or synthetic-safety failure remains in the verified local scope.

See [the complete build log](../BUILD_STATUS.md) and [submission checklist](SUBMISSION_CHECKLIST.md). Phase 8 is the authorized stopping point.
