# Feature traceability — Phase 8

Baseline: the user-confirmed repository requirements and authorized Phases 0–8. The original external pitch deck was not supplied. Status describes the fictional engineering scope only; NABZ has no clinical validation.

| Pitch / phase capability | Status | Implementation and evidence |
| --- | --- | --- |
| Responsive multilingual patient symptom assessment | Fully implemented and tested | Phase 2 UI, guided and constrained text, confirmation, real responses, duration/severity and correction. assessment.spec.ts, test_triage_api.py and accessibility.spec.ts. |
| Deterministic safety engine and independent review | Fully implemented and tested | Rules v1 experimental; arbitration.py, conversation.py, test_rules.py, test_conversation.py and frozen eval/safety_cases.json. Missing and uncertainty remain explicit; emergency floors retained. |
| Explainable Safety Trace and audit | Fully implemented and tested | DecisionTrace rendered from backend; rule IDs, source references, matched/retained evidence and review reasons. test_audit.py; actual hash-chain verifier and dashboard replay. |
| AI-assisted multilingual extraction | Partially implemented | Deterministic English/Hindi/Hinglish extraction and confirmation are connected and tested. Gemini/Ollama adapters use controlled transports in test_assistance.py; live inference quality/provider availability remains unverified. |
| English/Hindi voice | Partially implemented | Phase 3 bounded in-memory microphone, simulated transcript, editable confirmation, fixed bilingual spoken templates and local device fallback. assistance.spec.ts validates capture and controlled failures. Live Sarvam STT/TTS and installed voice availability on real devices remain unverified. |
| Mental wellbeing screening | Fully implemented and tested | Phase 4 published fictional PHQ-9/GAD-7 browser questionnaire and missing-response/scoring checks; wellbeing.spec.ts. Clinical and clinical-language review pending. |
| Crisis workflow | Fully implemented and tested | Static source-linked tab-session hold before scoring. crisis-evaluation.spec.ts runs 12 preauthored cases across four viewports; no cross-device hold guarantee. |
| Facility finder and location-aware discovery | Fully implemented and tested | Curated source-linked directory and fictional map, capability/hours ranking, explicit consent, approximate location, fallback list; facilities.spec.ts. Broader live listings/availability and actual contact reachability are partially implemented or unverified. |
| Synthetic ML research pipeline | Fully implemented and tested | Pinned DDXPlus downloader, training-only feature vocabulary, Logistic Regression/Random Forest/LightGBM benchmark and independent rerun. Actual Phase 8 model replay and native numeric artifact checksum. No pathology-to-urgency mapping. |
| Judge evaluation dashboard | Fully implemented and tested | Live fixture replay, recorded evidence, confusion matrices, language metrics, source-linked safety traces and native fixed sample inference/abstention; dashboard.spec.ts, research-dashboard.spec.ts. |
| Offline ASHA workspace | Fully implemented and tested | Four versioned catalog scenarios, manifest, precache, IndexedDB, consented retry, capability scope and revisions; test_asha.py, asha.spec.ts and scripts/test-asha-pwa.mjs. |
| Referral export and supervisor overview | Fully implemented and tested | English PDF with decoded URN UUID, scenario/referral state, actual local encounter counts; offline browser test and PDF visual review. |
| FHIR/ABDM prototype export | Planned | Optional FHIR R4 export deferred; no production interoperability or certification. |
| Clinical use and external deployment | Blocked | Independent clinical and clinical-language, privacy/legal, identity and transport review required; no configured public hosting resource in this repository. Local reproducible submission is the intended outcome. |

Actual run counts and limitations are maintained in BUILD_STATUS.md, with measured results in docs/EVALUATION.md and eval/. Implementation records for Phases 1–7 are linked from README.md.

Phase 8 verification included 134 passing clean backend tests, 164 browser cases verified across four viewports, an actual stopped-server persistent-browser PWA restart, all 157 independent synthetic API cases and 48 crisis executions. See [the final report](FINAL_REPORT.md) and [actual combined evaluation](../eval/phase8/results.json).
