import { z } from "zod";
import {
  sessionCreatedSchema, turnResponseSchema, scenarioCatalogSchema,
  versionedHealthSchema, replayResponseSchema,
  type AgeGroup, type TurnRequest, type ReplayRequest,
} from "@/lib/triage-contract";

export class TriageRequestError extends Error {
  constructor(readonly status: number) {
    super("The fictional assessment request could not be completed");
  }
}

async function request<T>(path: string, schema: z.ZodType<T>, body?: unknown, timeout = 15_000): Promise<T> {
  try {
    const response = await fetch(`/api/triage/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) throw new TriageRequestError(response.status);
    return schema.parse(await response.json());
  } catch (error) {
    if (error instanceof TriageRequestError) throw error;
    throw new TriageRequestError(503);
  }
}

export const createSession = (age_group: AgeGroup) =>
  request("sessions", sessionCreatedSchema, { simulated: true, age_group });
export const submitTurn = (body: TurnRequest) => request("turn", turnResponseSchema, body);
export const fetchScenarios = () => request("scenarios", scenarioCatalogSchema);
export async function fetchSystemHealth() {
  const response = await fetch("/api/triage/health", { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const result = versionedHealthSchema.safeParse(await response.json());
  if (!result.success || (response.status !== 200 && response.status !== 503)) {
    throw new TriageRequestError(503);
  }
  if ((response.status === 200) !== (result.data.status === "ok")) throw new TriageRequestError(503);
  return result.data;
}
export const runReplay = (body: ReplayRequest) => request("replay", replayResponseSchema, body, 180_000);
