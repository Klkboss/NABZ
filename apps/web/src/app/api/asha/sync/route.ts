import { batchSchema, resultSchema } from "@/lib/asha/contract";
import { readLocalJson, RequestRejected } from "@/lib/local-request";
import { noStoreJson } from "@/lib/triage-backend";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization || !/^Bearer [a-f0-9]{64}$/.test(authorization)) return noStoreJson({ detail: "Capability required" }, 401);
  if (request.headers.get("sec-fetch-site") === "cross-site") return noStoreJson({ detail: "Forbidden" }, 403);
  let body;
  try {
    body = batchSchema.parse(await readLocalJson(request, 24000));
  } catch (error) {
    if (error instanceof RequestRejected) return noStoreJson({ detail: error.message }, error.status);
    return noStoreJson({ detail: "Invalid fictional batch" }, 422);
  }
  try {
    const url = new URL("/api/v1/asha/sync", process.env.NABZ_BACKEND_URL ?? "http://127.0.0.1:8000");
    const response = await fetch(url, {
      method: "POST", headers: { authorization, "content-type": "application/json" },
      body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return noStoreJson({ detail: "Sync unavailable" }, response.status);
    return noStoreJson(resultSchema.parse(await response.json()));
  } catch { return noStoreJson({ detail: "Sync unavailable" }, 503); }
}
