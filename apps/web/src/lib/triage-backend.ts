import { NextResponse } from "next/server";
import { z } from "zod";
import { readLocalJson, RequestRejected } from "./local-request";

type BackendPath = "/sessions" | "/triage/turn" | "/health" | "/demo/scenarios" | "/research/report" | "/research/sample";
const headers = { "Cache-Control": "no-store" };

export async function backendJson(path: BackendPath, body?: unknown) {
  const url = new URL(`/api/v1${path}`, process.env.NABZ_BACKEND_URL ?? "http://127.0.0.1:8000");
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const json: unknown = await response.json();
  return { status: response.status, json };
}

export function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers });
}

export function serviceUnavailable() {
  return noStoreJson({ detail: "Decision service unavailable" }, 503);
}

export async function postToBackend<T>(
  request: Request, path: BackendPath, input: z.ZodType<T>,
  output: z.ZodType, successStatus: number,
) {
  let body: T;
  try {
    body = input.parse(await readLocalJson(request, 32768));
  } catch (error) {
    if (error instanceof RequestRejected) return noStoreJson({ detail: error.message }, error.status);
    return noStoreJson({ detail: "Invalid fictional structured request" }, 422);
  }
  try {
    const response = await backendJson(path, body);
    if (response.status === successStatus) {
      return noStoreJson(output.parse(response.json), successStatus);
    }
    if ([403, 404, 409, 413, 422, 429, 503].includes(response.status)) {
      return noStoreJson({ detail: "Backend could not complete the request" }, response.status);
    }
    return serviceUnavailable();
  } catch {
    return serviceUnavailable();
  }
}
