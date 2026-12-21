import { researchEnvelope } from "@/lib/research-contract";
import { backendJson, noStoreJson, serviceUnavailable } from "@/lib/triage-backend";

export async function GET() {
  try {
    const response = await backendJson("/research/report");
    if (response.status === 200) return noStoreJson(researchEnvelope.parse(response.json));
  } catch {
    // Missing or invalid reports are never rendered as measured evidence.
  }
  return serviceUnavailable();
}
