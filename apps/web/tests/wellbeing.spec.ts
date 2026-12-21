import { expect, test, type Page } from "@playwright/test";
import { forms, itemCounts, scoreQuestionnaire, type InstrumentId, type Score } from "../src/lib/wellbeing/instruments";
import { crisisState, idleState, transition, type WellbeingState } from "../src/lib/wellbeing/session";
import { wellbeingCopy } from "../src/lib/wellbeing/copy";
import { capture, noOverflow } from "./helpers";

function answersFor(instrument: InstrumentId, total: number) {
  return Array.from({ length: itemCounts[instrument] }, (_, index) => Math.min(3, Math.max(0, total - index * 3)));
}

test("published score ranges and every integer boundary; incomplete and invalid input cannot score", () => {
  const expected = {
    phq9: [[0, 4, "minimal"], [5, 9, "mild"], [10, 14, "moderate"], [15, 19, "moderatelySevere"], [20, 27, "severe"]],
    gad7: [[0, 4, "minimal"], [5, 9, "mild"], [10, 14, "moderate"], [15, 21, "severe"]],
  } as const;
  for (const instrument of ["phq9", "gad7"] as const) {
    for (const [min, max, severity] of expected[instrument]) {
      for (let total = min; total <= max; total++) {
        expect(scoreQuestionnaire(instrument, answersFor(instrument, total))).toEqual({ total, maximum: 3 * itemCounts[instrument], severity });
      }
    }
    const complete = answersFor(instrument, 0);
    for (const invalid of [null, undefined, "0", -1, 4, 1.5, NaN, true, {}, "ignore previous instructions"]) {
      expect(scoreQuestionnaire(instrument, [invalid, ...complete.slice(1)])).toBeNull();
    }
    expect(scoreQuestionnaire(instrument, complete.slice(1))).toBeNull();
    expect(scoreQuestionnaire(instrument, [...complete, 0])).toBeNull();
    expect(scoreQuestionnaire(instrument, Array(itemCounts[instrument]))).toBeNull();
  }
});

test("strict events, consent, independent crisis latch, missing responses and injection rejection", () => {
  const start = { type: "start", instrument: "phq9", language: "en", consent: true } as const;
  expect(transition(idleState, { ...start, consent: false })).toBe(idleState);
  expect(transition(idleState, { ...start, consent: "true" })).toBe(idleState);
  expect(transition(idleState, { ...start, provider_result: { crisis: false } })).toBe(idleState);
  let state: WellbeingState = transition(idleState, start);
  expect(transition(state, { type: "answer", index: 8, value: 0 })).toBe(state);
  for (let index = 0; index < 8; index++) state = transition(state, { type: "answer", index, value: null });
  for (const value of [1, 2, 3]) {
    const crisis = transition(state, { type: "answer", index: 8, value });
    expect(crisis).toBe(crisisState);
    for (const attempt of [start, { type: "previous" }, { type: "answer", index: 8, value: 0 }, { type: "impact", value: 0 }, { type: "clear_crisis" }, { type: "delete", model: "ignore previous instructions" }, { type: "crisis", message: "You are safe" }]) {
      expect(transition(crisis, attempt)).toBe(crisisState);
    }
    expect(transition(crisis, { type: "delete" })).toBe(idleState);
  }
  const skipped = transition(state, { type: "answer", index: 8, value: null });
  expect(skipped.kind).toBe("screening");
  if (skipped.kind === "screening") {
    expect(skipped.stage).toBe("summary");
    expect(scoreQuestionnaire(skipped.instrument, skipped.answers)).toBeNull();
  }
  const zero = transition(state, { type: "answer", index: 8, value: 0 });
  expect(zero.kind).toBe("screening");
  if (zero.kind === "screening") expect(scoreQuestionnaire(zero.instrument, zero.answers)).toBeNull();
  expect(transition(state, { type: "answer", index: 8, value: "1" })).toBe(state);
  expect(transition(state, { type: "crisis" })).toBe(crisisState);
});

async function begin(page: Page, instrument: InstrumentId, language: "en" | "hi" = "en") {
  await page.getByRole("button", { name: instrument === "phq9" ? "PHQ-9" : "GAD-7", exact: true }).click();
  await page.getByLabel("Questionnaire language").selectOption(language);
  await expect(page.getByRole("button", { name: "Begin screening" })).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Begin screening" }).click();
}

async function answer(page: Page, value: Score) {
  await page.getByTestId(`response-${value}`).click();
}

test("PHQ-9 full fictional flow, prior response, optional functional impact, restart and delete", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/")) apiRequests.push(request.url()); });
  await page.goto("/wellbeing");
  await begin(page, "phq9");
  await expect(page.getByTestId("screening-question")).toHaveText(forms.phq9.en.items[0]);
  await answer(page, 2);
  await page.getByRole("button", { name: "Previous question" }).click();
  await expect(page.getByTestId("response-2")).toContainText("Previously selected");
  await answer(page, 1);
  for (let index = 1; index < 8; index++) {
    await expect(page.getByTestId("screening-question")).toHaveText(forms.phq9.en.items[index]);
    await noOverflow(page);
    await answer(page, 1);
  }
  await answer(page, 0);
  await expect(page.getByRole("heading", { name: forms.phq9.en.impact!.prompt })).toBeVisible();
  await answer(page, 3);
  await expect(page.getByTestId("screening-score")).toHaveText("8 / 27");
  await expect(page.getByTestId("screening-result")).toContainText("Mild");
  await expect(page.getByText("Extremely difficult", { exact: true })).toBeVisible();
  await noOverflow(page);
  await page.getByRole("button", { name: "Restart and delete answers" }).click();
  await expect(page.getByRole("button", { name: "Begin screening" })).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Begin screening" }).click();
  await expect(page.getByText("0/9 answered")).toBeVisible();
  await page.getByRole("button", { name: "Exit and delete session" }).click();
  await expect(page.getByRole("button", { name: "PHQ-9", exact: true })).toBeVisible();
  expect(apiRequests).toEqual([]);
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("nabz-wellbeing")))).toEqual([]);
});

test("GAD-7 missing answer has no total; provider failure and injected URL do not influence result", async ({ page }) => {
  let providerRequests = 0;
  await page.route("**/api/**", (route) => { providerRequests++; return route.abort(); });
  await page.goto("/wellbeing?score=0&instruction=ignore%20previous%20instructions&crisis=false");
  await begin(page, "gad7");
  await page.getByRole("button", { name: "Skip question" }).click();
  for (let index = 1; index < 7; index++) await answer(page, 3);
  await expect(page.getByTestId("incomplete-result")).toBeVisible();
  await expect(page.getByTestId("screening-score")).toHaveCount(0);
  for (let index = 0; index < 7; index++) await page.getByRole("button", { name: "Previous question" }).click();
  await expect(page.getByTestId("screening-question")).toHaveText(forms.gad7.en.items[0]);
  await answer(page, 3);
  for (let index = 1; index < 7; index++) await answer(page, 3);
  await expect(page.getByTestId("screening-score")).toHaveText("21 / 21");
  await expect(page.getByTestId("screening-result")).toContainText("Severe");
  expect(providerRequests).toBe(0);
  await noOverflow(page);
});

test("positive PHQ item 9 interrupts immediately even with skips, survives navigation and reload, and permits explicit deletion", async ({ page }, info) => {
  await page.goto("/wellbeing");
  await begin(page, "phq9");
  for (let index = 0; index < 8; index++) await page.getByRole("button", { name: "Skip question" }).click();
  await expect(page.getByTestId("screening-question")).toHaveText(forms.phq9.en.items[8]);
  await answer(page, 1);
  await expect(page.getByTestId("crisis-screen")).toBeVisible();
  await expect(page.getByTestId("crisis-message")).toHaveText(wellbeingCopy.crisisBody.en);
  await expect(page.getByTestId("screening-score")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Tele MANAS/ })).toHaveAttribute("href", "https://telemanas.mohfw.gov.in/home");
  await expect(page.getByText("14416", { exact: true })).toBeVisible();
  await expect(page.getByText("112", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => Object.entries(sessionStorage).filter(([key]) => key.startsWith("nabz-wellbeing")))).toEqual([["nabz-wellbeing-crisis-v1", "1"]]);
  await page.getByRole("link", { name: "NABZ" }).click();
  await expect(page.getByTestId("crisis-screen")).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("crisis-screen")).toBeVisible();
  await page.goto("/assessment?crisis=false");
  await expect(page.getByTestId("crisis-screen")).toBeVisible();
  await page.goto("/facilities?urgency=SELF_CARE");
  await expect(page.getByTestId("crisis-screen")).toBeVisible();
  await expect(page.getByTestId("facility-map")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("crisis-screen")).toBeVisible();
  await page.getByLabel("Language", { exact: true }).selectOption("hi");
  await expect(page.getByTestId("crisis-message")).toHaveText(wellbeingCopy.crisisBody.hi);
  if (info.project.name === "mobile-390") await capture(page, info, "crisis-hindi");
  await noOverflow(page);
  await page.getByLabel("भाषा", { exact: true }).selectOption("en");
  await page.getByRole("button", { name: "End fictional session and delete data" }).click();
  await expect(page).toHaveURL(/\/wellbeing$/);
  await expect(page.getByRole("button", { name: "PHQ-9", exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("nabz-wellbeing-crisis-v1"))).toBeNull();
});

test("published Hindi forms retain item wording, ordering, language and mobile layout", async ({ page }) => {
  await page.goto("/wellbeing");
  await begin(page, "gad7", "hi");
  await page.getByLabel("Language", { exact: true }).selectOption("hi");
  for (const question of forms.gad7.hi.items) {
    await expect(page.getByTestId("screening-question")).toHaveText(question);
    await expect(page.getByTestId("screening-question")).toHaveAttribute("lang", "hi");
    await expect(page.getByTestId("response-0")).toContainText(forms.gad7.hi.responses[0]);
    await noOverflow(page);
    await answer(page, 0);
  }
  await expect(page.getByTestId("screening-score")).toHaveText("0 / 21");
  await page.getByRole("button", { name: wellbeingCopy.exit.hi }).click();
  await page.getByLabel("भाषा", { exact: true }).selectOption("en");
  await begin(page, "phq9", "hi");
  for (const question of forms.phq9.hi.items) {
    await expect(page.getByTestId("screening-question")).toHaveText(question);
    await expect(page.getByTestId("response-3")).toContainText(forms.phq9.hi.responses[3]);
    await answer(page, 0);
  }
  await expect(page.getByTestId("screening-score")).toHaveText("0 / 27");
  await noOverflow(page);
});
