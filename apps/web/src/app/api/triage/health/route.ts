import { backendJson, noStoreJson, serviceUnavailable } from "@/lib/triage-backend";
import { versionedHealthSchema } from "@/lib/triage-contract";

export async function GET() {
  try {
    const response = await backendJson("/health");
    const health = versionedHealthSchema.parse(response.json);
    if ((response.status === 200 && health.status === "ok")
      || (response.status === 503 && health.status === "degraded")) {
      return noStoreJson(health, response.status);
    }
  } catch {
    // Return a generic service error, with no infrastructure details.
  }
  return serviceUnavailable();
}
