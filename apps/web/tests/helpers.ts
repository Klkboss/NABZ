import { type Page, type TestInfo, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const screenshotDir = resolve(__dirname, "../../../docs/screenshots", process.env.NABZ_SCREENSHOT_PHASE === "phase8" ? "phase8" : "phase2");

export async function capture(page: Page, info: TestInfo, name: string, fullPage = true) {
  if (process.env.NABZ_CAPTURE_SCREENSHOTS !== "1") return;
  await mkdir(screenshotDir, { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({
    path: resolve(screenshotDir, `${info.project.name}-${name}.png`),
    fullPage, animations: "disabled", scale: "css",
  });
}

export async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}
