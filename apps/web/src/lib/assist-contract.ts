import { z } from "zod";
import { symptoms } from "@/lib/symptom-catalog";
import { severitySchema } from "@/lib/triage-contract";

export const languageSchema = z.enum(["auto", "en", "hi", "hinglish"]);
export type AssistLanguage = z.infer<typeof languageSchema>;
export const maxAudioBytes = 2 * 1024 * 1024;
export const maxAudioBase64 = Math.ceil(maxAudioBytes / 3) * 4;
const fictional = { simulated: z.literal(true) };
const provider = z.enum(["deterministic", "gemini", "ollama"]);
const failure = z.enum(["not_configured", "consent_required", "authentication", "rate_limited", "timeout", "unavailable", "invalid_output", "unsafe_input", "invalid_audio"]);
const known = z.string().refine((id) => Object.hasOwn(symptoms, id));
const evidence = z.strictObject({ start: z.number().int().min(0), end: z.number().int().positive(), text: z.string().min(1).max(500) });
const observation = z.strictObject({
  symptom_id: known, state: z.enum(["present", "absent", "uncertain"]),
  duration_hours: z.number().int().min(0).max(87600).nullable(), severity: severitySchema.nullable(),
  associated_symptoms: z.array(known).max(15), evidence, origin: provider,
}).refine((value) => value.state === "present" || (value.duration_hours === null && value.severity === null && value.associated_symptoms.length === 0));
// Preserve exact source string, including whitespace, for evidence offsets.
export const extractInput = z.strictObject({ ...fictional, text: z.string().min(1).max(500).refine((value) => Boolean(value.trim())), language: languageSchema, cloud_consent: z.boolean() });
export const extractionResponse = z.strictObject({
  provider, mode: z.enum(["deterministic", "live", "fallback"]), failure: failure.nullable(),
  observations: z.array(observation).max(16), unmapped: z.array(evidence).max(16),
  missing_information: z.array(z.strictObject({ symptom_id: known, fields: z.array(z.enum(["presence", "duration", "severity", "associated_symptoms"])) })).max(16),
  requires_review: z.boolean(), requires_confirmation: z.literal(true),
}).refine((value) => value.mode === "fallback" ? value.failure !== null && value.requires_review : value.failure === null)
  .refine((value) => value.mode === "deterministic" ? value.provider === "deterministic" : value.provider !== "deterministic");
export type ExtractionResponse = z.infer<typeof extractionResponse>;
export type Observation = z.infer<typeof observation>;
export const statusResponse = z.strictObject({ ai_provider: provider, ai_configured: z.boolean(), speech_provider: z.enum(["demo", "sarvam"]), speech_configured: z.boolean() });
export type AssistStatus = z.infer<typeof statusResponse>;
export const demoInput = z.strictObject({ ...fictional, language: languageSchema });
export const audioMime = z.literal("audio/wav");
export const transcribeInput = demoInput.extend({ cloud_consent: z.boolean(), mime_type: audioMime, duration_ms: z.number().int().min(1).max(30000), audio_base64: z.string().min(4).max(maxAudioBase64) });
export const transcriptResponse = z.strictObject({ mode: z.enum(["live", "simulated", "unavailable"]), provider: z.enum(["sarvam", "demo"]), transcript: z.string().min(1).max(500).nullable(), failure: failure.nullable() })
  .refine((value) => value.mode === "unavailable" ? value.transcript === null && value.failure !== null && value.provider === "sarvam" : value.transcript !== null && value.failure === null && value.provider === (value.mode === "simulated" ? "demo" : "sarvam"));
export const speechInput = z.strictObject({ ...fictional, template_id: z.string().min(1).max(100), language: z.enum(["en", "hi"]), cloud_consent: z.boolean() });
export const speechResponse = z.strictObject({ mode: z.enum(["live", "device"]), provider: z.enum(["sarvam", "browser"]), text: z.string().min(1).max(2500), audio_base64: z.string().min(4).max(maxAudioBase64).nullable(), failure: failure.nullable() })
  .refine((value) => value.mode === "live" ? value.provider === "sarvam" && value.audio_base64 !== null && value.failure === null : value.provider === "browser" && value.audio_base64 === null);
