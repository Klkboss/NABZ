import { expect, test } from "@playwright/test";
import { replayResponseSchema } from "../src/lib/triage-contract";
import { capture, noOverflow } from "./helpers";

test("judge dashboard shows real scenario evaluation and the actual backend safety trace", async ({ page }, info) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Explore demonstration scenarios" }).click();
  await expect(page.getByRole("heading", { name: "NABZ research dashboard" })).toBeVisible();
  await expect(page.getByText("No evaluation run yet.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run scenario — emergency-breathing", exact: true })).toBeEnabled();
  const fullSuite = info.project.name === "desktop-1280";
  const [response] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith("/api/triage/replay"), { timeout: 115_000 }),
    page.getByRole("button", { name: fullSuite ? "Run fictional suite" : "Run scenario — emergency-breathing", exact: true }).click(),
  ]);
  expect(response.status()).toBe(200);
  const result = replayResponseSchema.parse(await response.json());
  expect(result.cases.length).toBe(fullSuite ? 21 : 1);
  expect(result.cases.every((item) => item.passed)).toBe(true);
  if (fullSuite) {
    expect(result.cases.flatMap((item) => item.turns).some((turn) => turn.actual_status === 422)).toBe(true);
  }
  const observed = result.cases.flatMap((item) => item.turns).map((turn) => turn.observed).findLast((turn) => turn !== null);
  expect(observed).toBeTruthy();
  await expect(page.getByTestId("audit-hash")).toHaveText(observed!.audit_hash);
  await noOverflow(page);
  await capture(page, info, "judge-dashboard");
});
