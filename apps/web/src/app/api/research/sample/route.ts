import { predictionResponse, sampleInput } from "@/lib/research-contract";
import { postToBackend } from "@/lib/triage-backend";

export async function POST(request: Request) {
  return postToBackend(request, "/research/sample", sampleInput, predictionResponse, 200);
}
