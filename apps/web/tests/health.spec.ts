import { expect, test } from "@playwright/test";

test("landing page reports real backend and database connectivity", async ({ page, request }) => {
  const backend = await request.get("http://127.0.0.1:8001/health");
  expect(backend.status()).toBe(200);
  const proxy = await request.get("/api/health");
  expect(proxy.status()).toBe(200);
  expect(await proxy.json()).toEqual(await backend.json());

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Healthcare starts with being heard." })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Systems operational");
  await expect(page.getByText("Connected", { exact: true })).toBeVisible();
  await expect(page.getByText("Ready", { exact: true })).toBeVisible();
  await expect(page.getByText("NABZ has no clinical validation.")).toBeVisible();
  await page.getByRole("button", { name: "Check connection" }).click();
  await expect(page.getByRole("status")).toContainText("Systems operational");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("unavailable backend is reported visibly and can be retried", async ({ page }) => {
  await page.route("**/api/health", (route) =>
    route.fulfill({ status: 503, json: { status: "unreachable" } }),
  );
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("Service needs attention");
  await expect(page.getByText("Unreachable", { exact: true })).toBeVisible();
  await page.unroute("**/api/health");
  await page.getByRole("button", { name: "Check connection" }).click();
  await expect(page.getByRole("status")).toContainText("Systems operational");
});
