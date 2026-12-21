import { z } from "zod";
import { demoInput, extractInput, extractionResponse, speechInput, speechResponse, statusResponse, transcribeInput, transcriptResponse } from "@/lib/assist-contract";

async function request<T>(path: string, schema: z.ZodType<T>, body?: unknown, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(45_000);
  const response = await fetch(`/api/assist/${path}`, { method: body === undefined ? "GET" : "POST", cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body), signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  if (!response.ok) throw new Error("Assistance unavailable");
  return schema.parse(await response.json());
}

export const assistStatus = (signal?: AbortSignal) => request("status", statusResponse, undefined, signal);
export const extractSymptoms = (body: z.infer<typeof extractInput>) => request("extract", extractionResponse, body);
export const sampleTranscript = (body: z.infer<typeof demoInput>, signal?: AbortSignal) => request("demo", transcriptResponse, body, signal);
export const transcribeAudio = (body: z.infer<typeof transcribeInput>, signal?: AbortSignal) => request("transcribe", transcriptResponse, body, signal);
export const approvedSpeech = (body: z.infer<typeof speechInput>, signal?: AbortSignal) => request("speech", speechResponse, body, signal);
