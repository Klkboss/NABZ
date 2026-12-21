import { expect, test } from "@playwright/test";
import { ageSchema, sessionCreatedSchema, turnResponseSchema } from "../src/lib/triage-contract";
import { localizeQuestion, symptoms } from "../src/lib/symptom-catalog";
import { translate } from "../src/lib/i18n";
import { noOverflow } from "./helpers";

test("navigation, keyboard access, reduced motion, touch targets and contrast", async ({ page }, info) => {
  const expectedWidth = Number(info.project.name.split("-")[1]);
  expect(page.viewportSize()?.width).toBe(expectedWidth);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");

  async function contrast() {
    return page.evaluate(() => {
      function luminance(hex: string) {
        const raw = hex.trim().replace("#", "");
        const normalized = raw.length === 3 ? [...raw].map((character) => character.repeat(2)).join("") : raw;
        const channels = [0, 2, 4].map((offset) => parseInt(normalized.slice(offset, offset + 2), 16) / 255);
        const [r, g, b] = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      const style = getComputedStyle(document.documentElement);
      const pairs = [
        ["--foreground", "--background"], ["--foreground", "--card"], ["--muted-foreground", "--background"],
        ["--muted-foreground", "--card"], ["--muted-foreground", "--muted"], ["--primary-foreground", "--primary"],
        ["--primary", "--card"], ["--primary", "--muted"], ["--danger", "--danger-surface"],
        ["--warning", "--warning-surface"], ["--blue", "--blue-surface"], ["--success", "--success-surface"],
      ];
      return pairs.map(([text, background]) => {
        const a = luminance(style.getPropertyValue(text));
        const b = luminance(style.getPropertyValue(background));
        return { text, background, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
      });
    });
  }
  for (const pair of await contrast()) expect(pair.ratio, `${pair.text}/${pair.background}`).toBeGreaterThanOrEqual(4.5);
  const toggle = page.getByRole("button", { name: "Use dark theme" });
  const dimensions = await toggle.boundingBox();
  expect(dimensions?.width).toBeGreaterThanOrEqual(44);
  expect(dimensions?.height).toBeGreaterThanOrEqual(44);
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  for (const pair of await contrast()) expect(pair.ratio, `${pair.text}/${pair.background} dark`).toBeGreaterThanOrEqual(4.5);
  await page.getByRole("button", { name: "Use light theme" }).click();
  await noOverflow(page);

  if (expectedWidth < 1280) {
    await page.getByRole("button", { name: "Open navigation" }).click();
    await expect(page.getByRole("button", { name: "Close navigation" })).toHaveAttribute("aria-expanded", "true");
  }
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Facilities", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Find healthcare facilities", exact: true })).toBeVisible();
  await noOverflow(page);
  await page.getByRole("link", { name: "Return home" }).click();
  await page.getByRole("link", { name: "Learn more — Mental wellbeing" }).click();
  await expect(page.getByRole("heading", { name: "Mental wellbeing", exact: true })).toBeVisible();
  await noOverflow(page);
  await page.getByRole("link", { name: "Return home" }).click();
  await page.getByRole("link", { name: "Learn more — ASHA workspace" }).click();
  await expect(page.getByRole("heading", { name: "ASHA workspace", exact: true })).toBeVisible();
  await noOverflow(page);
  if (expectedWidth === 1280) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Home", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Healthcare starts with being heard." })).toBeVisible();
    await noOverflow(page);
  }
});

test("all safety and detail question translations match the live backend ontology", async ({ request }) => {
  const encountered = new Set<string>();
  for (const [age_group, nasal] of [["unknown", false], ["adult_18_64", false], ["adult_18_64", true]] as const) {
    const creation = await request.post("/api/triage/sessions", { data: { simulated: true, age_group: ageSchema.parse(age_group) } });
    expect(creation.status()).toBe(201);
    const session = sessionCreatedSchema.parse(await creation.json());
    const turn = await request.post("/api/triage/turn", {
      data: { session_id: session.session_id, expected_revision: 0, updates: nasal ? [{ symptom_id: "runny_nose", answer: "yes" }] : [] },
    });
    expect(turn.status()).toBe(200);
    const decision = turnResponseSchema.parse(await turn.json()).decision;
    for (const question of decision.unanswered_questions) {
      const first = !encountered.has(question.question_id);
      encountered.add(question.question_id);
      const localized = localizeQuestion(question, "hi");
      expect(localized.fallback, question.question_id).toBe(false);
      expect(localized.text).toMatch(/[\u0900-\u097F]/u);
      expect(localizeQuestion(question, "en").text).toBe(question.prompt);
      if (first) {
        for (const locale of ["en", "hi"] as const) {
          const spoken = await request.post("/api/assist/speech", { data: { simulated: true, template_id: question.question_id, language: locale, cloud_consent: false } });
          expect(spoken.status()).toBe(200);
          expect((await spoken.json()).text).toBe(localizeQuestion(question, locale).text);
        }
      }
    }
  }
  expect([...encountered].sort()).toEqual([
    ...Object.keys(symptoms).map((id) => `${id}:answer`),
    "age_group", "runny_nose:duration_hours", "runny_nose:severity",
  ].sort());
  for (const templateId of ["consentIntro", "inputIntro", "confirmationIntro", "followupIntro", "resultIntro", "guidanceEmergency", "guidanceUrgent", "guidanceSoon", "guidanceSelfCare", "guidanceReview"] as const) {
    for (const locale of ["en", "hi"] as const) {
      const spoken = await request.post("/api/assist/speech", { data: { simulated: true, template_id: templateId, language: locale, cloud_consent: false } });
      expect(spoken.status()).toBe(200);
      expect((await spoken.json()).text).toBe(translate(locale, templateId));
    }
  }
});
