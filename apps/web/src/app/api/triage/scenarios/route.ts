import { backendJson, noStoreJson, serviceUnavailable } from "@/lib/triage-backend";
import { scenarioCatalogSchema } from "@/lib/triage-contract";

export async function GET() {
  try {
    const response = await backendJson("/demo/scenarios");
    if (response.status === 200) return noStoreJson(scenarioCatalogSchema.parse(response.json));
  } catch {
    // Catalog unavailable.
  }
  return serviceUnavailable();
}
