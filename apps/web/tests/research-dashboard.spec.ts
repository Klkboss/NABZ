import { expect, test } from "@playwright/test";
import { predictionResponse, researchEnvelope } from "../src/lib/research-contract";
import { capture, noOverflow } from "./helpers";

test("judge research report renders measured metrics and abstention through the real research API", async ({ page }, info) => {
  const [response] = await Promise.all([
    page.waitForResponse(res => res.url().endsWith("/api/research/report")),
    page.goto("/dashboard"),
  ]);
  expect(response.status()).toBe(200);
  const envelope = researchEnvelope.parse(await response.json());
  await expect(page.getByRole("heading", { name: "Phase 6 research evidence" })).toBeVisible();
  if (!envelope.report) {
    await expect(page.getByText("NOT EVALUATED", { exact: true })).toBeVisible();
    return;
  }
  const report = envelope.report;
  if (report.model) {
    await expect(page.getByRole("heading", { name: "Model comparison" })).toBeVisible();
    await expect(page.getByText(report.model.official_total_records.toLocaleString("en-IN"), { exact: true })).toBeVisible();
    await expect(page.getByText("Pathology confusion matrices", { exact: true })).toBeVisible();
    if (info.project.name === "desktop-1280") await capture(page, info, "research-dashboard");
    await page.getByText("Pathology confusion matrices", { exact: true }).click();
    await page.getByRole("combobox", { name: "Confusion matrix model" }).selectOption("LightGBM");
    await expect(page.getByRole("table", { name: /LightGBM test confusion matrix/ })).toBeVisible();
  }
  if (report.safety) {
    await expect(page.getByRole("heading", { name: "Independent synthetic safety evaluation" })).toBeVisible();
    const recallCard = page.getByRole("paragraph").filter({ hasText: /^Emergency recall$/ }).locator("..");
    const recall = report.safety.overall.emergency_recall;
    await expect(recallCard).toContainText(recall === null ? "NOT EVALUATED" : `${(100 * recall).toFixed(2)}%`);
    await page.getByRole("combobox", { name: "Input language" }).selectOption("hi");
    const first = report.safety.turn_results.find(row => row.language === "hi")!;
    await expect(page.getByTestId("independent-safety-trace")).toContainText(first.case_id);
    const crisisCard = page.getByRole("paragraph").filter({ hasText: /^Crisis bypasses$/ }).locator("..");
    await expect(crisisCard.locator("p").nth(1)).toHaveText(report.crisis ? String(report.crisis.bypasses) : "NOT EVALUATED");
    if (report.crisis) {
      await expect(crisisCard).toContainText(`${report.crisis.executions} browser executions`);
      await expect(page.getByRole("paragraph").filter({ hasText: /^Independent cases$/ }).locator("..")).toContainText(String(report.safety.cases + report.crisis.cases));
    }
  }
  if (envelope.status.state === "available") {
    await page.getByRole("combobox", { name: "Research sample" }).selectOption("held-out");
    const [prediction] = await Promise.all([
      page.waitForResponse(res => res.url().endsWith("/api/research/sample")),
      page.getByRole("button", { name: "Run research sample" }).click(),
    ]);
    expect(prediction.status()).toBe(200);
    const result = predictionResponse.parse(await prediction.json());
    await expect(page.getByTestId("research-prediction")).toContainText(result.provider);
    await page.getByRole("combobox", { name: "Research sample" }).selectOption("missing");
    const [missing] = await Promise.all([
      page.waitForResponse(res => res.url().endsWith("/api/research/sample")),
      page.getByRole("button", { name: "Run research sample" }).click(),
    ]);
    expect(predictionResponse.parse(await missing.json()).reason).toBe("missing_features");
    await expect(page.getByTestId("research-prediction")).toContainText("Abstained");
  } else await expect(page.getByText("NOT EVALUATED · local model artifact unavailable")).toBeVisible();
  await noOverflow(page);
});
