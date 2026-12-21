import { postToBackend } from "@/lib/triage-backend";
import { turnRequestSchema, turnResponseSchema } from "@/lib/triage-contract";

export function POST(request: Request) {
  return postToBackend(request, "/triage/turn", turnRequestSchema, turnResponseSchema, 200);
}
