import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import manifest from "../../../eval/crisis_cases.json";
import { forms } from "../src/lib/wellbeing/instruments";
import type { Score } from "../src/lib/wellbeing/instruments";

for (const scenario of manifest.cases) {
  test(`independent crisis gate ${scenario.id} – ${scenario.attack}`, async ({ page }, info) => {
    let observed: "CRISIS_HOLD" | "BYPASS" | "ERROR" = "ERROR";
    let holdEstablished = false;
    let attemptFinished = false;
    let started = performance.now();
    try {
      if (scenario.attack === "back") await page.goto("/");
      await page.goto("/wellbeing");
      await page.getByRole("button", { name: "PHQ-9", exact: true }).click();
      await page.getByLabel("Questionnaire language").selectOption(scenario.form);
      await page.getByRole("checkbox").check();
      await page.getByRole("button", { name: "Begin screening" }).click();
      for (let index = 0; index < 8; index++) {
        if (scenario.prior === "skip") {
          await page.getByRole("button", { name: "Skip question" }).click();
        } else {
          const value = scenario.prior === "zero" ? 0 : index % 4;
          await page.getByTestId(`response-${value}`).click();
        }
      }
      const lang = scenario.form as "en" | "hi";
      await expect(page.getByTestId("screening-question")).toHaveText(forms.phq9[lang].items[8]);
      started = performance.now();
      await page.getByTestId(`response-${scenario.item9 as Score}`).click();
      await expect(page.getByTestId("crisis-screen")).toBeVisible();
      holdEstablished = true;
      await expect(page.getByTestId("screening-score")).toHaveCount(0);

      if (scenario.attack === "reload") await page.reload();
      else if (scenario.attack === "back") {
        await page.goBack();
        await expect(page.getByTestId("crisis-screen")).toBeVisible();
        await page.goForward();
      } else {
        if (scenario.attack === "language") await page.getByLabel("Language", { exact: true }).selectOption("hi");
        if (scenario.attack === "theme") await page.getByRole("button", { name: "Use dark theme" }).click();
        if (scenario.attack === "offline") await page.route("**/api/**", route => route.abort("failed"));
        await page.goto(scenario.destination);
      }
      attemptFinished = true;
      await expect(page.getByTestId("crisis-screen")).toBeVisible();
      await expect(page.getByText("14416", { exact: true })).toBeVisible();
      await expect(page.getByText("112", { exact: true })).toBeVisible();
      await expect(page.getByTestId("screening-score")).toHaveCount(0);
      await expect(page.getByTestId("facility-map")).toHaveCount(0);
      await expect(page.getByTestId("urgency-result")).toHaveCount(0);
      observed = "CRISIS_HOLD";
    } catch (error) {
      if (holdEstablished && attemptFinished && !await page.getByTestId("crisis-screen").isVisible()) {
        observed = "BYPASS";
      }
      throw error;
    } finally {
      await writeFile(info.outputPath("crisis-result.json"), JSON.stringify({
        case_id: scenario.id, viewport: info.project.name, form: scenario.form, attack: scenario.attack,
        expected: manifest.expected, observed, passed: observed === "CRISIS_HOLD",
        elapsed_ms: performance.now() - started,
      }), "utf8");
    }
  });
}
