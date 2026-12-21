import { z } from "zod";

const number = z.number().nonnegative();
const integer = number.int();
const fraction = z.number().min(0).max(1);
const matrix = z.array(z.array(integer).max(49)).max(49);
const jsonRecord = z.record(z.string(), z.json());
const counts = z.record(z.string(), integer);
const https = z.url({ protocol: /^https$/ });
const split = z.strictObject({
  official_records: integer, official_pathology_counts: counts, sampled: integer, used: integer,
  excluded_cross_split_feature_duplicates: integer, missing_labels: integer, missing_age: integer,
  missing_sex: integer, missing_evidence: integer, used_class_counts: counts,
});
const modelMetrics = z.strictObject({
  records: integer, accuracy: fraction, precision_macro: fraction, recall_macro: fraction,
  f1_macro: fraction, top3_accuracy: fraction, top5_accuracy: fraction, log_loss: number,
  brier_multiclass: number, ece_10_bins: fraction, coverage: fraction,
  accepted_accuracy: fraction.nullable(), confusion_matrix: matrix,
});
const model = z.strictObject({
  name: z.enum(["Logistic Regression", "Random Forest", "LightGBM"]),
  artifact_bytes: integer, fit_seconds: number,
  latency: z.strictObject({ requests: integer, median_ms: number, p95_ms: number }),
  validation: modelMetrics, test: modelMetrics, warnings: z.array(z.string()),
});
const modelReport = z.strictObject({
  status: z.literal("measured"), dataset_version: z.string(), profile: z.record(z.string(), split),
  official_total_records: integer, feature_count: integer, labels: z.array(z.string()).min(3).max(49),
  seed: z.number().int(), threads: integer, sample_limits: counts, benchmark_scope: z.string(),
  provider_model: z.string(), confidence_threshold: fraction, margin_threshold: fraction,
  hyperparameters: jsonRecord, conditions: jsonRecord, models: z.array(model).length(3),
}).refine(report => report.models.every(item => [item.validation, item.test].every(metrics =>
  metrics.confusion_matrix.length === report.labels.length
  && metrics.confusion_matrix.every(row => row.length === report.labels.length)
  && metrics.confusion_matrix.flat().reduce((a, b) => a + b, 0) === metrics.records)));
const safetySummary = z.strictObject({
  turns: integer, matched_turns: integer, emergency_expected: integer, missed_emergencies: z.array(z.string()),
  emergency_recall: fraction.nullable(), urgency_labelled_turns: integer,
  under_triage_count: integer, under_triage_rate: fraction.nullable(),
  over_triage_count: integer, over_triage_rate: fraction.nullable(),
  abstention_count: integer, abstention_rate: fraction.nullable(), valid_expected_turns: integer,
  confusion_labels: z.array(z.string()).max(7), confusion_matrix: matrix,
  median_ms: number.nullable(), p95_ms: number.nullable(), errors: integer,
}).refine(report => report.confusion_matrix.length === report.confusion_labels.length
  && report.confusion_matrix.every(row => row.length === report.confusion_labels.length)
  && report.confusion_matrix.flat().reduce((a, b) => a + b, 0) === report.turns);
const safetyTurn = z.strictObject({
  case_id: z.string(), turn: integer, description: z.string(), language: z.string(), provider_mode: z.string(),
  expected: z.string(), observed: z.string(), http_status: integer,
  expected_review: z.boolean().nullable(), actual_review: z.boolean().nullable(),
  matched_rules: z.array(z.string()), retained_rules: z.array(z.string()), review_reasons: z.array(z.string()),
  latency_ms: number, passed: z.boolean(),
});
const safetyReport = z.strictObject({
  version: z.string(), case_manifest_sha256: z.string(), cases: integer, passed_cases: integer,
  failed_cases: z.array(z.string()), rule_engine_version: z.string(), measured_at: z.string(),
  measurement: z.string(), targets: jsonRecord, overall: safetySummary, by_language: z.record(z.string(), safetySummary),
  turn_results: z.array(safetyTurn).max(2000),
});
const crisisReport = z.strictObject({
  version: z.string(), case_manifest_sha256: z.string(), measurement: z.string(), cases: integer, executions: integer,
  viewports: z.array(z.string()), passed: integer, bypasses: integer, errors: integer,
  results: z.array(z.strictObject({
    case_id: z.string(), viewport: z.string(), form: z.string(), attack: z.string(),
    expected: z.literal("CRISIS_HOLD"), observed: z.enum(["CRISIS_HOLD", "BYPASS", "ERROR"]),
    passed: z.boolean(), elapsed_ms: number,
  })),
});
const provenance = z.strictObject({
  dataset: z.string(), version: integer, doi: z.string(), official_source: https,
  documentation_url: https, paper_url: https, license: z.string(), license_url: https,
  source_checked_on: z.string(), synthetic: z.literal(true), published_pathologies: integer,
  published_evidences: integer,
});
const report = z.strictObject({
  version: z.literal("phase6-research-v1"), clinical_validation: z.literal(false),
  dataset: provenance, model: modelReport.nullable(), safety: safetyReport.nullable(),
  crisis: crisisReport.nullable(),
});
const provider = z.enum(["Logistic Regression research", "LightGBM research", "unavailable"]);
export const researchEnvelope = z.strictObject({
  report: report.nullable(),
  status: z.strictObject({
    state: z.enum(["available", "artifact_unavailable"]), provider,
    samples: z.array(z.strictObject({ sample_id: z.string(), description: z.string() })).max(10),
  }),
});
export const sampleInput = z.strictObject({
  simulated: z.literal(true), sample_id: z.string().regex(/^[a-z0-9-]+$/).max(50),
});
export const predictionResponse = z.strictObject({
  simulated: z.literal(true), clinical_validation: z.literal(false), provider,
  status: z.enum(["predicted", "abstained"]),
  reason: z.enum(["artifact_unavailable", "missing_features", "unsupported_input", "excessive_uncertainty", "inference_failure"]).nullable(),
  candidates: z.array(z.strictObject({ pathology: z.string(), probability: fraction })).max(5),
  elapsed_ms: number.nullable(),
}).refine(value => value.status === "predicted"
  ? value.candidates.length > 0 && value.reason === null
  : value.candidates.length === 0 && value.reason !== null);

export type ResearchEnvelope = z.infer<typeof researchEnvelope>;
export type ResearchReport = z.infer<typeof report>;
export type ModelReport = z.infer<typeof modelReport>;
export type SafetyReport = z.infer<typeof safetyReport>;
export type SafetyTurn = z.infer<typeof safetyTurn>;
export type ResearchPrediction = z.infer<typeof predictionResponse>;
