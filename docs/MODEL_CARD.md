# Phase 6 model card

**Status:** Experimental synthetic pathology ranking research. NABZ has no clinical validation.

## Intended scope and environment

The judge dashboard compares Logistic Regression, Random Forest and LightGBM on the verified English DDXPlus v2 release. The task is multiclass prediction of the simulated ground-truth pathology from age group, sex and a structured list of observed synthetic evidences. Candidate probabilities are experimental pathology scores. Patient assessment routes, urgent/emergency rules, independent review state and crisis hold remain independent of differential prediction.

The actual Windows 11 development machine had an Intel Core i5-13450HX, 16 logical CPUs and 16,873,545,728 bytes of installed RAM. Python 3.12.6, scikit-learn 1.10.0, LightGBM 4.7.0, NumPy 2.5.5 and SciPy 1.18.1 were recorded. The fits use seed 2026, two CPU threads and bounded samples from the published splits. Full training on 1.29 million records with a multiclass boosted-tree learner and forest was outside the development machine's memory and runtime envelope. The optional locked uv research group and training CLI provide repeatable, configurable fits.

## Preprocessing and leakage controls

- Stream and count the verified ZIP files. Use seeded reservoir samples within each original split and retain a first exemplar if a sampled class would otherwise be absent.
- Coarsen age into groups, encode sex categorically and encode validated observed binary, categorical and multichoice tokens as sparse indicators.
- Fit dictionary vectorization on training only. Pathology is the target. The generated differential, initial evidence selection, condition severity and condition metadata are excluded from features.
- Exclude exact engineered-feature duplicates from validation if present in the used training set. Exclude test feature duplicates found in either preceding used split. Records never move between official splits. The final benchmark used 30,000/5,722/5,688 records and 504 training vocabulary features. Shared synthetic generation and within-split repeated patterns still limit independence.

## Actual final test measurements

| Model | Accuracy | Macro precision | Macro recall | Macro F1 | Top-3 | Top-5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Logistic Regression | 99.56% | 99.40% | 99.44% | 99.40% | 100.00% | 100.00% |
| Random Forest | 98.63% | 96.62% | 94.72% | 95.16% | 99.84% | 99.91% |
| LightGBM | 99.54% | 99.35% | 98.92% | 99.09% | 99.96% | 99.98% |

| Model | Log loss | Multiclass Brier | 10-bin ECE | Median / p95 inference | Artifact bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Logistic Regression | 0.01696 | 0.00702 | 0.00689 | 0.20 / 0.23 ms | 730,175 |
| Random Forest | 0.56662 | 0.20713 | 0.35461 | 26.32 / 35.89 ms | 1,273,312 |
| LightGBM | 0.01588 | 0.00790 | 0.00202 | 0.83 / 1.33 ms | 4,958,694 |

Macro metrics weight all 49 pathologies equally. No calibration transform was fitted. ECE is top-class expected calibration error with ten equal-width confidence bins, and multiclass Brier is the mean sum of squared class probability errors. These describe synthetic pathology targets only. The classification metrics score unthresholded outputs. Coverage and accepted accuracy separately quantify fixed research thresholds (Logistic Regression 99.74% coverage and 99.72% accepted accuracy). Local timings used five warm-ups and 100 sequential held-out rows, including encoding and prediction, excluding HTTP. A separate actual provider smoke probe measured 540.74 ms for its first supported example (including initial sparse-library loading) and 0.60 ms for the subsequent low-confidence abstention. Those single probes differ from the warm benchmark protocol. Artifacts use native numeric logistic JSON, compressed research-only forest joblib and native LightGBM text. Different formats affect size comparison.

See [actual model results](../eval/model_results.json), [comparison chart](../eval/model_comparison.png), [calibration chart](../eval/calibration_comparison.png) and [LightGBM confusion chart](../eval/lightgbm_confusion.png). The dashboard provides matrices for all three models.

## Pilot result and provider selection

Initial execution encountered extensionless ZIP members and scikit-learn forest compatibility with 64-bit sparse indices. Those errors were corrected by selecting the pinned member and using bounded 32-bit sparse indices. The first complete pilot exposed LightGBM numerical instability (validation accuracy 7.04%, test accuracy 6.29%, saturated confidence). The actual [pilot report](../eval/pilot_model_results.json) is retained. Final LightGBM settings use L2 regularization, bounded Newton updates and 90 boosting rounds to address that validation instability. The pilot test metrics had already been seen, so the final test is held out from fitting with prior pilot exposure. It is not a pristine confirmatory holdout following configuration changes.

Provider selection uses validation macro F1 among the native numeric formats supported for inference. Logistic Regression scored 99.82% validation macro F1 compared with 99.46% for LightGBM and was selected. Random Forest serves as a baseline. The runtime loader verifies SHA-256, feature and class dimensions and probability outputs. Logistic coefficients and intercepts are numeric JSON, evaluated with stable softmax. LightGBM native text is supported. The serialized forest artifact is used solely for research measurement and is never loaded by the service.

The provider abstains when artifacts are missing or corrupt, required age/sex/evidence features are missing, evidence is unsupported, probabilities are invalid, or confidence is below 0.60 or first/second score margin below 0.10. These fixed thresholds are unreviewed engineering examples. The actual local artifact predicted for a supported held-out synthetic sample and abstained on the lowest-confidence selected held-out example, missing inputs and unknown code. The endpoint accepts only fixed server-owned fictional sample identifiers.

Locally trained native artifacts live in the ignored `apps/api/data/research-v1` folder. Phase 8 bundles the original checksum-verified Logistic Regression numeric JSON and fictional manifest in `apps/api/nabz/research/bundled` with source and license attribution; the default provider falls back to that snapshot when the local manifest is absent. Explicitly selected or locally present but invalid artifacts abstain. The dashboard displays recorded results even when a model is unavailable. The SignalProvider-compatible adapter reports an unavailable, non-eligible signal if explicitly installed in a triage evaluator because the two vocabularies have no reviewed mapping. No differential output can change urgency.

## Limitations

The high scores describe performance on an artificial generator. Evidence completeness, shared generation, rare classes, age coarsening, pilot test exposure and absence of an independent clinical holdout restrict interpretation. Clinician differential agreement, real-world calibration, external validity, safety and Indian pathways remain unverified. Appropriate clinical, ethics, privacy and clinical-language review is required before real patient use.

## Phase 8 reproducibility

The same bounded benchmark was rerun from verified publisher files and produced the rounded model scores recorded in this card. [Phase 8 measured replay](../eval/phase8/model_results.json) contains the actual new report and conditions. The bundled native artifact is the prior selected source-linked logistic snapshot, with [attribution](../apps/api/nabz/research/bundled/ATTRIBUTION.md) and manifest SHA-256. The optimized native inference path is tested against the previous sparse-matrix reference on supported bundled examples; uncertainty thresholds and safety labels are unchanged. See [Phase 8 performance evidence](../eval/phase8_performance.json).
