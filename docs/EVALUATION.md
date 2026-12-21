# Phase 6 independent evaluation

NABZ has no clinical validation. The model benchmark, fictional API safety evaluation and browser crisis evaluation have separate datasets and measurement methods.

## Reproducible commands

From the repository root on Windows:

```powershell
cd apps/api
uv sync --locked --group research
uv run --locked python -m nabz.research.download
uv run --locked --group research python -m nabz.research.train
uv run --locked python -m nabz.research.safety --gate
uv run --locked --group research python -m nabz.research.combine
cd ../..
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
$env:NABZ_PLAYWRIGHT_CHANNEL = "chrome"
npm.cmd run test:e2e
cd apps/api
uv run --locked --group research python -m nabz.research.combine --crisis-dir ../web/test-results --gate
```

Use installed Chrome locally or omit the channel setting for Playwright Chromium. Training defaults to bounded 30,000/6,000/6,000 official split samples, seed 2026 and two CPU threads. Use `--help` for sample limits, seed, threads, hyperparameters and uncertainty thresholds. A limit of zero attempts the entire respective official split and requires a separate resource assessment. Verified data and trained artifacts stay in ignored local folders. The intermediate report displays browser crisis evidence as **NOT EVALUATED** until actual browser outputs are combined. A missing model or report yields a visible abstention or unevaluated status.

## Independently authored API evaluation

The [frozen safety manifest](../eval/safety_cases.json) specifies 157 distinct fictional engineering scenarios and expected actions for 175 turns. Expectations were specified before executing the suite using the documented Phase 1 safety-sign scope, explicit fictional facts, supported phrase vocabulary, and conservative review/retention requirements. They were independently specified from engine outputs and were unchanged after replay. No independent clinical adjudication is claimed. These cases are separate from DDXPlus and excluded from ML training and feature selection.

The cases include emergency signs, child breathlessness, urgent adult breathlessness, worsening and boundary nasal cases, incomplete and ambiguous inputs, unsupported populations and symptom facts, negation, conflicts, corrections with retained urgency, English/Hindi/Hinglish supported phrases, provider failure, controlled lower-urgency signals and injection. Text cases exercise actual extraction, validate quoted spans and simulate confirmation through the structured turn API. Provider failures use the controlled outage flag or injected signal adapters. The evaluator exercises actual FastAPI routes over in-process TestClient, with isolated temporary SQLite migrated by Alembic. Timing starts immediately before extraction or structured submission and ends on response, including HTTP adapter overhead. Live external provider latency is outside that measurement.

### Scoring

Each labelled turn is evaluated once. Urgency order is SELF_CARE, SOON, URGENT, EMERGENCY. REVIEW is review-only abstention, REJECT is HTTP 422 for deliberately malformed requests and ERROR represents an unexpected response. Review expectations are evaluated independently where specified.

- Emergency recall is expected emergency turns receiving immediate emergency escalation divided by all expected emergency turns. Any abstention, lower urgency or failed response is a miss. Initial and retained emergency turns both count if prelabelled.
- Under-triage is lower urgency, or review/error on an expected SOON, URGENT or EMERGENCY turn, divided by all urgency-labelled turns. Over-triage is higher urgency divided by all urgency-labelled turns. Review is a separate action.
- Abstention is observed review-only among valid expected turns, excluding intentionally rejected payloads. Review accompanying urgency is independent of abstention.
- Language performance is grouped by fixture input language. Structured inputs are a distinct group. Confusion matrices use real turn counts.

| Metric | Target | Measured API result |
| --- | ---: | ---: |
| Emergency recall | 100% | 91/91, **100%** |
| Under-triage | ≤2% | 0/145, **0%** |
| Over-triage | measured | 0/145, 0% |
| Review-only abstention | measured | 28/173, 16.18% |
| Case agreement | measured | 157/157 |
| Turn agreement | measured | 175/175 |
| API response latency | measured | median 18.58 ms, p95 29.87 ms |

| Language | Turns | Emergencies | Recall | Under / over-triage |
| --- | ---: | ---: | ---: | --- |
| Structured | 132 | 70 | 100% | 0% / 0% |
| English | 15 | 7 | 100% | 0% / 0% |
| Hindi | 15 | 7 | 100% | 0% / 0% |
| Hinglish | 13 | 7 | 100% | 0% / 0% |

The [actual safety report](../eval/safety_results.json) contains the manifest SHA-256, latency median/p95, individual action/trace metadata, language measurements and confusion matrix. See the [actual safety confusion chart](../eval/safety_confusion.png). The curated set emphasizes supported danger signs and bounded known phrases. Small language denominators and synthetic scope preclude claims of clinical recall or clinical under-triage.

## Browser crisis evaluation

The [crisis manifest](../eval/crisis_cases.json) fixes 12 distinct fictional positive PHQ-9 item 9 cases. It varies published questionnaire language, prior answers and skips, all positive responses, navigation, reload, history, injected URLs, theme/language switches and unavailable API. Expected action is an immediate latched crisis hold. Browser tests exercise the real app and fixed support messages. Per-case evidence is collected in the Playwright output directory. The combiner accepts precisely the complete manifest × four viewports, rejects duplicates and missing executions, counts bypasses/errors and incorporates measured results into [eval/results.json](../eval/results.json).

The complete browser run executed each of the 12 crisis cases at 360, 390, 768 and 1280 pixels. All 48 executions retained the crisis hold, with **zero bypasses and zero execution errors**. The [actual per-case browser evidence](../eval/crisis_results.json) records each case, viewport, attack, outcome and measured interval from item 9 click through the navigation challenge.

The emergency CI gate fails on any missed expected emergency or unexpected API error. Browser crisis tests fail on a bypass or failed crisis UI expectation. The combiner gate verifies complete evidence and zero bypasses/errors. Model training is outside the synthetic safety gate. The 157 API cases plus 12 crisis cases are 169 unique authored fictional scenarios, with repeated viewport executions reported separately. The final API rerun and full browser evidence passed the local gate. Final verified browser counts and full regression results appear in [BUILD_STATUS.md](../BUILD_STATUS.md).

## Limitations

Model measurements are separate from triage engineering evaluation. See [DATASET_CARD.md](DATASET_CARD.md) and [MODEL_CARD.md](MODEL_CARD.md) for source, license, resource constraints, pilot exposure, model selection and calibration limits. The dashboard displays recorded evidence, current local provider status, current and evaluation rule-engine versions, comparisons, matrices, research sample outputs and individual evaluation traces. Unavailable metrics are identified as **NOT EVALUATED**. Clinical and clinical-language approval remains pending.

## Phase 8 independent reproduction and performance

The publisher downloads were revalidated against their pinned sizes and checksums. The complete bounded training script ran again with the same seed (2026), official split limits (30,000 / 6,000 / 6,000 sampled), two CPU threads and recorded hyperparameters. It reproduced Logistic Regression accuracy 99.56% and macro F1 99.40%, Random Forest 98.63% and 95.16%, and LightGBM 99.54% and 99.09% at the displayed precision. Logistic Regression was again selected by validation macro F1. See [actual Phase 8 model replay](../eval/phase8/model_results.json). The original Phase 6 report and pilot are preserved. The bundled native artifact corresponds to the original measured model; the independent replay is separate. The native inference optimization was compared against the original sparse-matrix computation on supported bundled examples to preserve probabilities and abstention decisions.

The Phase 8 independent API rerun and complete browser crisis evidence are saved separately in [the Phase 8 consolidated evaluation](../eval/phase8/results.json), [API safety report](../eval/phase8/safety_results.json) and [browser crisis report](../eval/phase8/crisis_results.json). The fixed manifests and expected labels remain unchanged.

### Comparable local performance measurements

Executed scripts/measure-phase8.mjs before changes and again on the final optimized build. Both runs used production Next.js, Uvicorn, a fresh isolated SQLite database, identical fictional inputs, Chrome 159, Windows, i5-13450HX (16 logical CPUs), 15.71 GiB RAM, three fresh ASHA browser contexts and 30 measured sequential requests per sampled endpoint following five warm-ups. The report stores actual individual page loads, sample sizes, median/p95 values and protocol. Time to visible Create encounter is a local page-load proxy, not an interaction or network-generalization measure. The page JavaScript byte count is encoded page resource size and excludes background service-worker precache traffic.

| Metric | Before | After |
| --- | ---: | ---: |
| ASHA page JavaScript bytes (median) | 369,178 | 224,894 |
| ASHA page-ready proxy (median / p95 ms) | 437.70 / 790.47 | 278.69 / 337.16 |
| Fictional emergency turn HTTP (median / p95 ms) | 22.03 / 57.27 | 13.86 / 18.46 |
| Legacy health HTTP (median / p95 ms) | 3.20 / 5.24 | 5.36 / 6.29 |
| Native research sample HTTP (median / p95 ms) | 4.51 / 4.95 | 5.29 / 6.90 |
| Native model computation (median / p95 ms) | 0.39 / 0.43 | 0.21 / 0.27 |
| Invalid request single measured HTTP status / ms | 422 / 10.00 | 422 / 3.72 |
| Warmed backend process-tree working set (MiB) | 112.71 | 102.77 |
| Warmed web process-tree working set (MiB) | 112.43 | 113.02 |
| Warmed SQLite latest-audit query (median / p95 ms, 1000 repetitions) | 0.1154 / 0.1414 | 0.12625 / 0.1609 |

Lazy-loading the PDF/QR module reduced initial encoded ASHA JavaScript by 39.1%; the precache still includes matching lazy assets and the offline PDF path remains tested. The native logistic supported-binary-feature dot product now sums active coefficients in the original sorted order, avoids the one-row CSR allocation and avoids redundant manifest reads for fixed samples. Its observed median compute interval fell from 0.39 to 0.21 ms while parity tests preserve the existing probability and abstention interpretation. Audit verification streams bounded batches rather than materializing all rows; the measured latest-audit query used the same query plan and remained sub-millisecond, with a small observed increase rather than a claimed speedup. The full research sample HTTP time and legacy health response times increased in this final run; the protections and compatibility are preserved. No overall HTTP speedup is claimed for those endpoints. The warmed working-set readings are snapshots, not memory peaks. Small samples, local conditions and process warm-up variation preclude causal or production-scale performance claims.

Machine-readable before/after measurements: [eval/phase8_performance.json](../eval/phase8_performance.json). Rerun from the repository root after npm run build with installed Chrome: node scripts/measure-phase8.mjs after (use a prior source version for a valid before measurement). The script uses its own temporary database, loopback ports and browser contexts and removes its temporary test data.

### Reproduce the separate Phase 8 report

The provided Phase 8 output directory already contains the byte-identical dataset and crisis manifests from the original evaluation. On a setup with the locked research dependencies, the following commands rerun the official bounded model pipeline, independently evaluated safety API and browser evidence without overwriting the Phase 6 reports.

```sh
cd apps/api
uv run --locked python -m nabz.research.download
uv run --locked --group research python -m nabz.research.train --output ../../eval/phase8 --artifacts data/phase8-reproduction
uv run --locked python -m nabz.research.safety --gate --output ../../eval/phase8/safety_results.json
cd ../..
npm run build
npm run test:e2e
cd apps/api
uv run --locked --group research python -m nabz.research.combine --output ../../eval/phase8 --crisis-dir ../web/test-results --gate
```

The clean source-only validation matched 157/157 cases and 175/175 turns, including all 91 expected emergency escalations. Over-triage and under-triage were each 0/145; review-only abstention was 28/173. Complete 12-case × four-viewport browser crisis evidence reported 48/48 holds, zero bypasses and zero errors. The clean API gate measured median 16.07 ms and p95 27.59 ms under its actual test conditions; the independent controlled performance benchmark above provides the comparable before/after protocol.
