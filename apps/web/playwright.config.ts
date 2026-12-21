import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  workers: 2,
  timeout: 120_000,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3001",
    trace: "retain-on-failure",
    channel: process.env.NABZ_PLAYWRIGHT_CHANNEL || undefined,
    launchOptions: { args: ["--use-fake-device-for-media-stream"] },
  },
  projects: [
    {
      name: "mobile-360",
      use: { ...devices["Pixel 7"], viewport: { width: 360, height: 800 }, deviceScaleFactor: 1 },
    },
    {
      name: "mobile-390",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 },
    },
    {
      name: "tablet-768",
      use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 }, hasTouch: true, deviceScaleFactor: 1 },
    },
    {
      name: "desktop-1280",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 },
    },
  ],
  webServer: [
    {
      cwd: resolve(__dirname, "../api"),
      command: "uv run --locked --group research alembic upgrade head && uv run --locked --group research uvicorn nabz.main:app --host 127.0.0.1 --port 8001",
      env: { NABZ_DATABASE_URL: "sqlite:///./data/e2e.db", NABZ_AI_PROVIDER: "deterministic", NABZ_SPEECH_PROVIDER: "demo" },
      url: "http://127.0.0.1:8001/api/v1/health",
      timeout: 120_000,
    },
    {
      cwd: __dirname,
      command: "npm run start -- --hostname 127.0.0.1 --port 3001",
      env: { NABZ_BACKEND_URL: "http://127.0.0.1:8001" },
      url: "http://127.0.0.1:3001",
      timeout: 120_000,
    },
  ],
});
