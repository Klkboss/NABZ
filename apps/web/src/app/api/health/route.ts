import { NextResponse } from "next/server";
import { backendHealthSchema } from "@/lib/health";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    const backend = new URL("/health", process.env.NABZ_BACKEND_URL ?? "http://127.0.0.1:8000");
    const response = await fetch(backend, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    const report = backendHealthSchema.parse(await response.json());
    if (
      (response.status === 200 && report.status === "ok") ||
      (response.status === 503 && report.status === "degraded")
    ) {
      return NextResponse.json(report, { status: response.status, headers });
    }
  } catch {
    // Do not expose infrastructure URLs, configuration, or upstream error details.
  }
  return NextResponse.json({ status: "unreachable" }, { status: 503, headers });
}
