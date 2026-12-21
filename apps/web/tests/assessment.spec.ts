import { expect, test, type Page } from "@playwright/test";
import { translate, type Locale } from "../src/lib/i18n";
import { ageLabels, localizeQuestion, symptomLabel, urgencyLabels } from "../src/lib/symptom-catalog";
import { turnResponseSchema, type TurnResponse } from "../src/lib/triage-contract";
import { capture, noOverflow } from "./helpers";

async function consent(page: Page, locale: Locale = "en") {
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  await page.getByRole("combobox", { name: t("ageLabel") }).selectOption("adult_18_64");
  await page.getByRole("checkbox", { name: t("consentCheck") }).check();
  await page.getByRole("button", { name: t("continue"), exact: true }).click();
  await expect(page.getByRole("heading", { name: t("inputTitle") })).toBeVisible();
}

async function committedTurn(page: Page, action: () => Promise<void>): Promise<TurnResponse> {
  const [response] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith("/api/triage/turn") && response.request().method() === "POST"),
    action(),
  ]);
  expect(response.status()).toBe(200);
  return turnResponseSchema.parse(await response.json());
}

test("complete real patient demonstration at the requested viewport", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("Systems operational");
  await expect(page.getByRole("img", { name: translate("en", "imageAlt") })).toBeVisible();
  await page.waitForFunction(() => [...document.images].every((image) => image.complete && image.naturalWidth > 0));
  await noOverflow(page);
  await capture(page, info, "landing");

  const locale: Locale = info.project.name === "mobile-390" ? "hi" : "en";
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  if (locale === "hi") {
    await page.getByRole("combobox", { name: "Language" }).selectOption("hi");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await page.getByRole("button", { name: t("darkTheme") }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  }
  await page.getByRole("link", { name: t("startAssessment"), exact: true }).click();
  await consent(page, locale);

  if (info.project.name === "mobile-390") {
    await page.getByRole("textbox", { name: t("textLabel") }).fill("naak beh rahi hai");
  } else if (info.project.name === "tablet-768") {
    await page.getByRole("textbox", { name: t("textLabel") }).fill("नाक बह रही है");
  } else {
    await page.getByRole("button", { name: symptomLabel("runny_nose", locale), exact: true }).click();
  }
  await expect(page.getByRole("button", { name: t("recordingStart"), exact: true })).toBeEnabled();
  await page.getByRole("button", { name: t("reviewSymptoms") }).click();
  const confirmation = page.getByRole("group", { name: symptomLabel("runny_nose", locale) });
  await expect(confirmation.getByRole("radio", { name: t("yes"), exact: true })).toBeChecked();
  // Exercise reversible symptom editing before submission.
  await confirmation.getByRole("radio", { name: t("unsure"), exact: true }).press("Space");
  await expect(confirmation.getByRole("radio", { name: t("unsure"), exact: true })).toBeChecked();
  await confirmation.getByRole("radio", { name: t("yes"), exact: true }).press("Space");
  await expect(confirmation.getByRole("radio", { name: t("yes"), exact: true })).toBeChecked();
  await noOverflow(page);
  await capture(page, info, "confirmation");

  let result = await committedTurn(page, () => page.getByRole("button", { name: t("confirmContinue") }).click());
  let count = 0;
  while (result.next_question && count < 30) {
    const question = result.next_question;
    const panel = page.locator("[data-question-id]");
    await expect(panel).toHaveAttribute("data-question-id", question.question_id);
    await expect(page.getByRole("heading", { name: localizeQuestion(question, locale).text, exact: true })).toBeVisible();
    await noOverflow(page);
    if (count === 0) await capture(page, info, "followup");
    let action: () => Promise<void>;
    if (question.kind === "duration_hours") {
      await page.getByLabel(t("hours"), { exact: true }).fill("48");
      action = () => page.getByRole("button", { name: t("continue"), exact: true }).click();
    } else if (question.kind === "severity") {
      action = () => page.getByRole("button", { name: t("mild"), exact: true }).click();
    } else if (question.kind === "age_group") {
      action = () => page.getByRole("button", { name: ageLabels.adult_18_64[locale], exact: true }).click();
    } else {
      const yes = ["gradual_onset", "runny_nose"].includes(question.symptom_id ?? "");
      action = () => page.getByRole("button", { name: t(yes ? "yes" : "no"), exact: true }).click();
    }
    result = await committedTurn(page, action);
    count += 1;
  }
  expect(count).toBeGreaterThan(8);
  expect(result.next_question).toBeNull();
  expect(result.decision.final_urgency).toBe("SELF_CARE");
  expect(result.decision.human_review_required).toBe(false);
  expect(result.decision.matched_rules.map((rule) => rule.rule_id)).toContain("SC-COLD-001");
  await expect(page).toHaveURL(/\/assessment\/result$/);
  await expect(page.getByTestId("urgency-result")).toHaveText(urgencyLabels.SELF_CARE[locale]);
  await expect(page.getByTestId("audit-hash")).toHaveText(result.audit_hash);
  await expect(page.getByText("SC-COLD-001", { exact: true }).first()).toBeVisible();
  await noOverflow(page);
  await capture(page, info, "self-care-result");
  // A failed safety correction must not expose the previous self-care decision
  // as current when the user navigates back to the result.
  await page.getByRole("button", { name: t("correctAnswers") }).click();
  await page.getByRole("combobox", { name: t("chooseFact") }).selectOption("severe_breathing_difficulty");
  await page.getByRole("radio", { name: t("yes"), exact: true }).press("Space");
  await page.route("**/api/triage/turn", (route) => route.abort("failed"), { times: 1 });
  await page.getByRole("button", { name: t("submitCorrection") }).click();
  await expect(page.getByRole("alert").filter({ hasText: t("failedRequest") })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: t("unverifiedResult") })).toBeVisible();
  await expect(page.getByTestId("urgency-result")).toHaveCount(0);
  await page.getByRole("button", { name: t("returnAssessment") }).click();
  await expect(page.getByRole("heading", { name: t("correctionTitle") })).toBeVisible();
  await expect(page.getByRole("combobox", { name: t("chooseFact") })).toHaveValue("severe_breathing_difficulty");
  const corrected = await committedTurn(page, () => page.getByRole("button", { name: t("retry"), exact: true }).click());
  expect(corrected.decision.final_urgency).toBe("EMERGENCY");
  await expect(page.getByTestId("urgency-result")).toHaveText(urgencyLabels.EMERGENCY[locale]);
});

test("request failure is recoverable, emergency is immediate, correction retains escalation", async ({ page }, info) => {
  await page.goto("/assessment");
  await consent(page);
  await page.getByRole("button", { name: symptomLabel("severe_breathing_difficulty", "en"), exact: true }).click();
  await page.getByRole("button", { name: "Review symptoms" }).click();
  // A deliberately simulated network interruption. The retry sends a real backend request.
  await page.route("**/api/triage/turn", (route) => route.abort("failed"), { times: 1 });
  await page.getByRole("button", { name: "Confirm and continue" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The decision could not be verified" })).toBeVisible();
  await expect(page.getByTestId("urgency-result")).toHaveCount(0);
  const result = await committedTurn(page, () => page.getByRole("button", { name: "Retry", exact: true }).click());
  expect(result.revision).toBe(1);
  expect(result.decision.final_urgency).toBe("EMERGENCY");
  expect(result.next_question).toBeNull();
  await expect(page.getByTestId("urgency-result")).toHaveText("Emergency");
  await expect(page.getByText("Follow-up paused for escalation", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("E-BREATH-001", { exact: true }).first()).toBeVisible();
  if (info.project.name === "desktop-1280") await capture(page, info, "emergency-result");
  await page.getByRole("button", { name: "Correct a recorded answer" }).click();
  await page.getByRole("radio", { name: "No", exact: true }).press("Space");
  await expect(page.getByRole("radio", { name: "No", exact: true })).toBeChecked();
  const corrected = await committedTurn(page, () => page.getByRole("button", { name: "Submit correction" }).click());
  expect(corrected.decision.final_urgency).toBe("EMERGENCY");
  expect(corrected.decision.human_review_required).toBe(true);
  expect(corrected.decision.retained_rule_matches.map((rule) => rule.rule_id)).toContain("E-BREATH-001");
  await expect(page.getByTestId("urgency-result")).toHaveText("Emergency");
  await expect(page.getByText("Retained safety rules")).toBeVisible();
  await noOverflow(page);
});

test("unsupported negated text is not sent to triage verbatim and requires human review", async ({ page }) => {
  await page.goto("/assessment");
  await consent(page);
  await page.getByRole("textbox", { name: "Fictional symptom phrases" }).fill("no rash");
  await page.getByRole("button", { name: "Review symptoms" }).click();
  await expect(page.getByText("Unrecognised text requires review")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Unsure", exact: true })).toBeChecked();
  const [request, response] = await Promise.all([
    page.waitForRequest((request) => request.url().endsWith("/api/triage/turn") && request.method() === "POST"),
    page.waitForResponse((response) => response.url().endsWith("/api/triage/turn")),
    page.getByRole("button", { name: "Confirm and continue" }).click(),
  ]);
  expect(request.postData()).not.toContain("no rash");
  expect(request.postDataJSON().updates).toEqual([{ symptom_id: "unmapped_symptom", answer: "unsure" }]);
  expect(response.status()).toBe(200);
  const decision = turnResponseSchema.parse(await response.json()).decision;
  expect(decision.final_urgency).toBeNull();
  expect(decision.human_review_required).toBe(true);
  expect(decision.review_reasons).toContain("UNSUPPORTED_SYMPTOM");
  await page.getByRole("button", { name: "View current result" }).click();
  await expect(page.getByTestId("urgency-result")).toHaveText("Human review required");
  await expect(page.getByRole("button", { name: "Continue follow-up" })).toBeVisible();
  await noOverflow(page);
});

test("urgent and soon categories are rendered from actual backend results", async ({ page }) => {
  await page.goto("/assessment");
  await consent(page);
  await page.getByRole("button", { name: symptomLabel("unusual_breathlessness", "en"), exact: true }).click();
  await page.getByRole("button", { name: "Review symptoms" }).click();
  const urgent = await committedTurn(page, () => page.getByRole("button", { name: "Confirm and continue" }).click());
  expect(urgent.decision.final_urgency).toBe("URGENT");
  await expect(page.getByTestId("urgency-result")).toHaveText("Urgent");
  await page.getByRole("button", { name: "Start a new fictional case" }).click();
  await consent(page);
  await page.getByRole("button", { name: symptomLabel("runny_nose", "en"), exact: true }).click();
  await page.getByText("Show all guided signs", { exact: true }).click();
  await page.getByRole("button", { name: symptomLabel("worsening_symptoms", "en"), exact: true }).click();
  await page.getByRole("button", { name: "Review symptoms" }).click();
  const soon = await committedTurn(page, () => page.getByRole("button", { name: "Confirm and continue" }).click());
  expect(soon.decision.final_urgency).toBe("SOON");
  if (soon.conversation_state === "AWAITING_ANSWER") await page.getByRole("button", { name: "View current result" }).click();
  await expect(page.getByTestId("urgency-result")).toHaveText("Soon");
  await noOverflow(page);
});
