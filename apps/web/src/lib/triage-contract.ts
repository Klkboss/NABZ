import { z } from "zod";

export const urgencySchema = z.enum(["EMERGENCY", "URGENT", "SOON", "SELF_CARE"]);
export const ageSchema = z.enum(["unknown", "child", "adult_18_64", "older_adult"]);
export const answerSchema = z.enum(["yes", "no", "unsure"]);
export const severitySchema = z.enum(["mild", "moderate", "severe", "unsure"]);
const symptomId = z.string().regex(/^[a-z][a-z0-9_]{0,63}$/);
const sessionId = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const durationSchema = z.union([z.number().int().min(0).max(87600), z.literal("unsure")]);
const factStateSchema = z.enum(["present", "absent", "uncertain"]);
const factDetails = {
  duration_hours: durationSchema.nullable(),
  severity: severitySchema.nullable(),
  associated_symptoms: z.array(symptomId).max(16),
};

export const symptomFactSchema = z.strictObject({
  symptom_id: symptomId,
  state: factStateSchema,
  ...factDetails,
});

export const symptomUpdateSchema = z.strictObject({
  symptom_id: symptomId,
  answer: answerSchema,
  action: z.enum(["answer", "correct"]).optional(),
  duration_hours: durationSchema.nullable().optional(),
  severity: severitySchema.nullable().optional(),
  associated_symptoms: z.array(symptomId).max(16).optional(),
}).refine((value) => value.answer === "yes" || (
  value.duration_hours == null && value.severity == null && !value.associated_symptoms?.length
), "Details require a present symptom");

export const sessionCreateSchema = z.strictObject({
  simulated: z.literal(true),
  age_group: ageSchema.optional(),
  simulate_provider_outage: z.boolean().optional(),
});

export const sessionCreatedSchema = z.strictObject({
  session_id: sessionId,
  revision: z.literal(0),
  simulated: z.literal(true),
  rule_engine_version: z.string(),
  disclaimer: z.string(),
});

export const turnRequestSchema = z.strictObject({
  session_id: sessionId,
  expected_revision: z.number().int().min(0).max(1_000_000),
  age_group: ageSchema.nullable().optional(),
  correct_age_group: z.boolean().optional(),
  updates: z.array(symptomUpdateSchema).max(32).optional(),
}).refine((value) => !value.correct_age_group || value.age_group != null, "Age correction requires a group");

export const questionSchema = z.strictObject({
  question_id: z.string(),
  kind: z.enum(["answer", "age_group", "duration_hours", "severity"]),
  symptom_id: symptomId.nullable(),
  prompt: z.string(),
  options: z.array(z.string()),
}).refine((question) => {
  const expected = {
    answer: ["yes", "no", "unsure"],
    age_group: ageSchema.options,
    duration_hours: ["unsure"],
    severity: severitySchema.options,
  }[question.kind];
  return (question.kind === "age_group" ? question.symptom_id === null : question.symptom_id !== null)
    && question.options.join(",") === expected.join(",");
}, "Unexpected question options");

const sourceSchema = z.strictObject({
  title: z.string(),
  source_url: z.string().refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && ["www.nhs.uk", "nhs.uk"].includes(url.hostname)
        && !url.username && !url.password && !url.port;
    } catch {
      return false;
    }
  }),
  source_version: z.string(),
  accessed_on: z.string(),
  intended_context: z.string(),
});

const conditionSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("state"), symptom_id: symptomId, equals: z.enum(["present", "absent"]),
  }),
  z.strictObject({
    kind: z.literal("severity"), symptom_id: symptomId, equals: z.enum(["mild", "moderate", "severe"]),
  }),
  z.strictObject({
    kind: z.literal("duration_hours"), symptom_id: symptomId, operator: z.enum(["gte", "lte"]),
    hours: z.number().int().min(0).max(87600),
  }),
]);

const populationSchema = z.enum(["any_fictional_age", "adult_18_64", "child"]);
const ruleMatchSchema = z.strictObject({
  rule_id: z.string(),
  description: z.string(),
  urgency: urgencySchema,
  applicable_population: populationSchema,
  matched_conditions: z.array(conditionSchema),
  source: sourceSchema,
  review_status: z.literal("experimental_unreviewed"),
  known_limitations: z.string(),
});

const providerSchema = z.strictObject({
  availability: z.enum(["not_configured", "available", "unavailable"]),
  proposed_urgency: urgencySchema.nullable(),
  eligible: z.boolean(),
});

export const reviewReasonSchema = z.enum([
  "MISSING_INFORMATION", "UNCERTAIN_INFORMATION", "CONFLICTING_INFORMATION", "UNSUPPORTED_SYMPTOM",
  "UNSUPPORTED_POPULATION", "OUTSIDE_SUPPORTED_PATTERN", "HIGHER_RISK_CONTEXT", "OTHER_CONCERNS",
  "PROVIDER_UNAVAILABLE", "SAFETY_CORRECTION", "RETAINED_ESCALATION",
]);

export const decisionReasonSchema = z.enum([
  "DETERMINISTIC_RULE_MATCH", "ELIGIBLE_PROVIDER_ESCALATION", "RETAINED_SAFETY_ESCALATION",
  "SELF_CARE_WITHHELD", "NO_ELIGIBLE_URGENCY", "HUMAN_REVIEW_REQUIRED",
]);

export const decisionSchema = z.strictObject({
  rule_engine_version: z.string(),
  age_group: ageSchema,
  confirmed_facts: z.array(symptomFactSchema),
  uncertain_facts: z.array(symptomFactSchema),
  conflicting_facts: z.array(symptomFactSchema),
  conflicting_age_group: z.boolean(),
  unanswered_questions: z.array(questionSchema),
  unsupported_symptom_ids: z.array(symptomId),
  applicable_rule_ids: z.array(z.string()),
  matched_rules: z.array(ruleMatchSchema),
  retained_rule_matches: z.array(ruleMatchSchema),
  source_references: z.array(sourceSchema),
  ml_signal: providerSchema,
  llm_signal: providerSchema,
  deterministic_urgency: urgencySchema.nullable(),
  retained_safety_urgency: urgencySchema.nullable(),
  final_urgency: urgencySchema.nullable(),
  human_review_required: z.boolean(),
  review_reasons: z.array(reviewReasonSchema),
  decision_reasons: z.array(decisionReasonSchema),
  clinical_validation: z.literal(false),
});

const conversationStateSchema = z.enum(["AWAITING_ANSWER", "HUMAN_REVIEW", "ESCALATED", "COMPLETE"]);
export const turnResponseSchema = z.strictObject({
  session_id: sessionId,
  revision: z.number().int().positive(),
  simulated: z.literal(true),
  conversation_state: conversationStateSchema,
  next_question: questionSchema.nullable(),
  decision: decisionSchema,
  audit_hash: hash,
  disclaimer: z.string(),
}).refine((value) => {
  const urgency = value.decision.final_urgency;
  if (urgency === "EMERGENCY" || urgency === "URGENT") {
    return value.conversation_state === "ESCALATED" && value.next_question === null;
  }
  if (urgency === "SELF_CARE" && value.decision.human_review_required) return false;
  if (urgency === null && !value.decision.human_review_required) return false;
  return (value.conversation_state === "AWAITING_ANSWER") === (value.next_question !== null);
}, "Inconsistent decision response");

export const versionedHealthSchema = z.strictObject({
  service: z.literal("nabz-api"),
  mode: z.literal("demo"),
  status: z.enum(["ok", "degraded"]),
  database: z.enum(["ready", "unavailable"]),
  version: z.string(),
  rule_engine_version: z.string(),
  clinical_validation: z.literal(false),
}).refine((value) => (value.status === "ok") === (value.database === "ready"));

const expectedTurnSchema = z.strictObject({
  http_status: z.union([z.literal(200), z.literal(422)]),
  final_urgency: urgencySchema.nullable(),
  human_review_required: z.boolean().nullable(),
  conversation_state: conversationStateSchema.nullable(),
  matched_rule_ids: z.array(z.string()),
  retained_rule_ids: z.array(z.string()),
  required_review_reasons: z.array(reviewReasonSchema),
});

const scenarioSchema = z.strictObject({
  scenario_id: z.string(),
  simulated: z.literal(true),
  description: z.string(),
  label_basis: z.string(),
  session: sessionCreateSchema,
  turns: z.array(z.strictObject({
    request: z.record(z.string(), z.json()),
    expected: expectedTurnSchema,
  })).min(1),
});

export const scenarioCatalogSchema = z.strictObject({
  dataset_version: z.string(),
  fictional_only: z.literal(true),
  label_status: z.literal("independently_specified_engineering_expectations_unreviewed"),
  scenarios: z.array(scenarioSchema).min(1),
});

export const replayRequestSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("scenario"), scenario_id: z.string().min(1).max(100) }),
  z.strictObject({ kind: z.literal("suite") }),
]);

const replayTurnSchema = z.strictObject({
  expected: expectedTurnSchema,
  actual_status: z.number().int(),
  passed: z.boolean(),
  observed: turnResponseSchema.nullable(),
});

export const replayResponseSchema = z.strictObject({
  dataset_version: z.string(),
  cases: z.array(z.strictObject({
    scenario_id: z.string(),
    passed: z.boolean(),
    turns: z.array(replayTurnSchema),
  })),
});

export type Urgency = z.infer<typeof urgencySchema>;
export type AgeGroup = z.infer<typeof ageSchema>;
export type Answer = z.infer<typeof answerSchema>;
export type Severity = z.infer<typeof severitySchema>;
export type SymptomFact = z.infer<typeof symptomFactSchema>;
export type SymptomUpdate = z.infer<typeof symptomUpdateSchema>;
export type SessionCreated = z.infer<typeof sessionCreatedSchema>;
export type TurnRequest = z.infer<typeof turnRequestSchema>;
export type TurnResponse = z.infer<typeof turnResponseSchema>;
export type Question = z.infer<typeof questionSchema>;
export type DecisionTrace = z.infer<typeof decisionSchema>;
export type RuleMatch = z.infer<typeof ruleMatchSchema>;
export type VersionedHealth = z.infer<typeof versionedHealthSchema>;
export type ScenarioCatalog = z.infer<typeof scenarioCatalogSchema>;
export type DemoScenario = z.infer<typeof scenarioSchema>;
export type ExpectedTurn = z.infer<typeof expectedTurnSchema>;
export type ReplayRequest = z.infer<typeof replayRequestSchema>;
export type ReplayResponse = z.infer<typeof replayResponseSchema>;
