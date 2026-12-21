import { postToBackend } from "@/lib/triage-backend";
import { sessionCreateSchema, sessionCreatedSchema } from "@/lib/triage-contract";

export function POST(request: Request) {
  return postToBackend(request, "/sessions", sessionCreateSchema, sessionCreatedSchema, 201);
}
