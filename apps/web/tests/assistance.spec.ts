import { expect, test, type Page } from "@playwright/test";
import { noOverflow } from "./helpers";

async function start(page: Page) {
  await page.goto("/assessment");
  await page.getByRole("combobox", { name: "Fictional person's age group" }).selectOption("adult_18_64");
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Which symptoms are reported?" })).toBeVisible();
}

test("fictional sample is labeled, editable and confirmed before the real triage request", async ({ page }) => {
  await start(page);
  await expect(page.getByText("Demo · sample transcript only; live transcription is unavailable.")).toBeVisible();
  const committed: unknown[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/triage/turn")) committed.push(request.postDataJSON()); });
  const [demo] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith("/api/assist/demo")),
    page.getByRole("button", { name: "Load fictional sample transcript" }).click(),
  ]);
  expect((await demo.json()).mode).toBe("simulated");
  await expect(page.getByText("Simulated transcript loaded (no audio transcribed). Edit the text above.")).toBeVisible();
  const input = page.getByRole("textbox", { name: "Fictional symptom phrases" });
  await expect(input).toHaveValue("Mild runny nose for 2 days, no fever");
  await input.fill("mild runny nose for 2 days, no chest pain, बुखार नहीं है");
  const [extraction] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith("/api/assist/extract")),
    page.getByRole("button", { name: "Review symptoms" }).click(),
  ]);
  expect(extraction.status()).toBe(200);
  await expect(page.getByRole("group", { name: "Runny or blocked nose" }).getByRole("radio", { name: "Yes" })).toBeChecked();
  await expect(page.getByRole("group", { name: "Chest discomfort" }).getByRole("radio", { name: "No", exact: true })).toBeChecked();
  await expect(page.getByRole("group", { name: "Fever or chills" }).getByRole("radio", { name: "No", exact: true })).toBeChecked();
  await expect(page.getByText("Duration · 48 Hours")).toBeVisible();
  await expect(page.getByText("Severity · Mild")).toBeVisible();
  expect(committed).toHaveLength(0);
  await noOverflow(page);
  const [turn] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith("/api/triage/turn")),
    page.getByRole("button", { name: "Confirm and continue" }).click(),
  ]);
  expect(turn.status()).toBe(200);
  expect(turn.request().postDataJSON().updates).toEqual([
    { symptom_id: "runny_nose", answer: "yes", duration_hours: 48, severity: "mild" },
    { symptom_id: "chest_discomfort", answer: "no" }, { symptom_id: "fever_or_chills", answer: "no" },
  ]);
  expect(turn.request().postData()).not.toContain("mild runny nose");
});

test("microphone permission denial is recoverable without uploading audio", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: () => Promise.reject(new DOMException("Test denial", "NotAllowedError")) });
  });
  await start(page);
  let uploads = 0;
  page.on("request", (request) => { if (request.url().endsWith("/api/assist/transcribe")) uploads++; });
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.getByRole("region", { name: "Voice input" }).getByRole("alert")).toContainText("Microphone unavailable or permission denied");
  expect(uploads).toBe(0);
  await page.getByRole("button", { name: "Cancel / discard recording" }).click();
  await page.getByRole("textbox", { name: "Fictional symptom phrases" }).fill("fever");
  await page.getByRole("button", { name: "Review symptoms" }).click();
  await expect(page.getByRole("group", { name: "Fever or chills" })).toBeVisible();
});

test("synthetic microphone recording stops, converts to WAV and discards locally", async ({ page, context }) => {
  await context.grantPermissions(["microphone"]);
  await start(page);
  let uploads = 0;
  page.on("request", (request) => { if (request.url().endsWith("/api/assist/transcribe")) uploads++; });
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(page.getByText("Recording fictional audio")).toBeVisible();
  await expect(page.getByRole("button", { name: "Review symptoms" })).toBeDisabled();
  await page.waitForTimeout(600); // Collect synthetic microphone frames, not real patient audio.
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.getByText("Recording ready to transcribe")).toBeVisible();
  await expect(page.getByRole("button", { name: "Transcribe with Sarvam" })).toHaveCount(0);
  await page.getByRole("button", { name: "Cancel / discard recording" }).click();
  await expect(page.getByRole("button", { name: "Start recording" })).toBeEnabled();
  expect(uploads).toBe(0);
  await noOverflow(page);
});

test("network disconnection during extraction preserves explicit emergency and review", async ({ page }) => {
  await start(page);
  await page.getByRole("textbox", { name: "Fictional symptom phrases" }).fill("severe breathing difficulty");
  await page.route("**/api/assist/extract", (route) => route.abort("internetdisconnected"), { times: 1 });
  await page.getByRole("button", { name: "Review symptoms" }).click();
  await expect(page.getByText("Provider unavailable or output rejected", { exact: false })).toBeVisible();
  await expect(page.getByRole("group", { name: "Extreme breathing difficulty" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Unrecognised symptom" }).getByRole("radio", { name: "Unsure" })).toBeChecked();
  const [turn] = await Promise.all([
    page.waitForResponse((response) => response.url().endsWith("/api/triage/turn")),
    page.getByRole("button", { name: "Confirm and continue" }).click(),
  ]);
  const { decision } = await turn.json();
  expect(decision.final_urgency).toBe("EMERGENCY");
  expect(decision.human_review_required).toBe(true);
  await expect(page.getByTestId("urgency-result")).toHaveText("Emergency");
});

test("approved speech endpoint and device playback controls", async ({ page }) => {
  // Simulate only the OS-local speech engine; the approved text comes from FastAPI.
  await page.addInitScript(() => {
    const spoken = { text: "", paused: false, stopped: false };
    Object.defineProperty(window, "__speechTest", { value: spoken });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class { constructor(public text: string) {} } });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [{ localService: true, lang: "en-IN" }],
      speak: (utterance: { text: string }) => { spoken.text = utterance.text; },
      pause: () => { spoken.paused = true; }, resume: () => { spoken.paused = false; }, cancel: () => { spoken.stopped = true; },
    } });
  });
  await page.goto("/assessment");
  const [response] = await Promise.all([
    page.waitForResponse((entry) => entry.url().endsWith("/api/assist/speech")),
    page.getByRole("button", { name: "Read aloud" }).click(),
  ]);
  const body = await response.json();
  expect(body.mode).toBe("device");
  expect(body.audio_base64).toBeNull();
  await expect(page.getByText("Device voice", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, "__speechTest").text)).toBe(body.text);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  expect(await page.evaluate(() => Reflect.get(window, "__speechTest").paused)).toBe(true);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.getByRole("button", { name: "Stop audio" }).click();
  expect(await page.evaluate(() => Reflect.get(window, "__speechTest").stopped)).toBe(true);
  await expect(page.getByRole("button", { name: "Read aloud" })).toBeVisible();
});
