import { expect, test } from "@playwright/test";

test("local API proxy rejects foreign writes and oversized data; page security headers", async ({ request }) => {
  const home = await request.get("/");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");
  expect(home.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  const foreign = await request.post("/api/triage/sessions", {
    headers: { Origin: "https://other.example" }, data: { simulated: true },
  });
  expect(foreign.status()).toBe(403);
  const oversized = await request.post("/api/triage/sessions", {
    headers: { "Content-Type": "application/json" }, data: " ".repeat(40000),
  });
  expect(oversized.status()).toBe(413);
  const invalid = await request.post("/api/triage/sessions", { data: { simulated: false } });
  expect(invalid.status()).toBe(422);
  expect(invalid.headers()["cache-control"]).toBe("no-store");
});
