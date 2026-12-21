import { z } from "zod";
import { readLocalJson, RequestRejected } from "@/lib/local-request";
import { noStoreJson } from "@/lib/triage-backend";
import { demoInput, extractInput, extractionResponse, maxAudioBase64, speechInput, speechResponse, statusResponse, transcribeInput, transcriptResponse } from "@/lib/assist-contract";

const operations: Record<string, { path: string; input: z.ZodType; output: z.ZodType; limit: number }> = {
  extract: { path: "extract", input: extractInput, output: extractionResponse, limit: 8192 },
  demo: { path: "transcribe/demo", input: demoInput, output: transcriptResponse, limit: 2048 },
  transcribe: { path: "transcribe", input: transcribeInput, output: transcriptResponse, limit: maxAudioBase64 + 2048 },
  speech: { path: "speech", input: speechInput, output: speechResponse, limit: 2048 },
};

async function forward(path: string, schema: z.ZodType, body?: unknown) {
  try {
    const url = new URL(`/api/v1/ai/${path}`, process.env.NABZ_BACKEND_URL ?? "http://127.0.0.1:8000");
    const response = await fetch(url, { method: body === undefined ? "GET" : "POST", cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(40_000) });
    if (!response.ok) return noStoreJson({ detail: "Assistance request unavailable" }, [403, 413, 422, 429].includes(response.status) ? response.status : 503);
    return noStoreJson(schema.parse(await response.json()));
  } catch { return noStoreJson({ detail: "Assistance request unavailable" }, 503); }
}

export async function GET(_request: Request, { params }: { params: Promise<{ operation: string }> }) {
  return (await params).operation === "status" ? forward("status", statusResponse) : noStoreJson({ detail: "Unknown operation" }, 404);
}

export async function POST(request: Request, { params }: { params: Promise<{ operation: string }> }) {
  const operation = (await params).operation;
  if (!Object.hasOwn(operations, operation)) return noStoreJson({ detail: "Unknown operation" }, 404);
  const { path, input, output, limit } = operations[operation];
  try {
    return forward(path, output, input.parse(await readLocalJson(request, limit)));
  } catch (error) {
    if (error instanceof RequestRejected) return noStoreJson({ detail: error.message }, error.status);
    return noStoreJson({ detail: "Invalid fictional assistance request" }, 422);
  }
}
