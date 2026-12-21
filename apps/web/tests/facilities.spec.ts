import { expect, test, type Page } from "@playwright/test";
import { coordinatesSchema, demoCenter, facilities, facilitySchema, manualLocations, officialResources } from "../src/lib/facilities/catalog";
import { approximateLocation, directionsUrl, distanceKm, rankFacilities } from "../src/lib/facilities/ranking";
import { facilityCopy } from "../src/lib/facilities/copy";
import { turnResponseSchema } from "../src/lib/triage-contract";
import { translate } from "../src/lib/i18n";
import { symptomLabel } from "../src/lib/symptom-catalog";
import { capture, noOverflow } from "./helpers";

const copy = facilityCopy;
const cards = (page: Page) => page.getByTestId("facility-card");
const card = (page: Page, id: string) => page.locator(`[data-facility-id="${id}"]`);

async function published(page: Page) {
  await page.getByRole("radio", { name: copy.published.en }).check();
  await expect(cards(page)).toHaveCount(3);
}

async function locationRequest(page: Page) {
  const button = page.getByRole("button", { name: copy.useLocation.en });
  await expect(button).toBeDisabled();
  await page.getByRole("checkbox", { name: copy.locationConsent.en }).check();
  await button.click();
}

test("catalog provenance, coordinate validation, radius and urgency matching", () => {
  expect(facilities.length).toBe(8);
  expect(new Set(facilities.map((facility) => facility.id)).size).toBe(facilities.length);
  for (const facility of facilities) {
    if (facility.provenance === "fictional") {
      expect(facility.phone).toBeNull();
      expect(facility.sourceUrl).toBeNull();
      expect(facility.verifiedOn).toBeNull();
      expect(directionsUrl(facility)).toBeNull();
    } else {
      expect(facility.sourceUrl).toMatch(/^https:\/\//);
      expect(facility.verifiedOn).toBe("2026-12-21");
      if (facility.coordinates) {
        expect(facility.coordinateSource).toMatch(/^https:\/\//);
        const url = new URL(directionsUrl(facility)!);
        expect(url.searchParams.get("destination")).toBe(`${facility.coordinates.latitude},${facility.coordinates.longitude}`);
        expect(url.searchParams.has("origin")).toBe(false);
      } else expect(directionsUrl(facility)).toBeNull();
    }
  }
  expect(officialResources.emergency.phone).toBe("112");
  expect(officialResources.mentalHealth.phone).toBe("14416");
  expect(officialResources.mentalHealth.alternate).toBe("1800-891-4416");
  for (const invalid of [{ latitude: 91, longitude: 0 }, { latitude: 0, longitude: 181 }, { latitude: NaN, longitude: 0 }, { latitude: "28", longitude: 77 }, { latitude: 0 }, null]) {
    expect(coordinatesSchema.safeParse(invalid).success).toBe(false);
    expect(approximateLocation(invalid)).toBeNull();
  }
  expect(approximateLocation({ latitude: 28.6855, longitude: 77.30801 })).toEqual({ latitude: 28.69, longitude: 77.31 });
  expect(facilitySchema.safeParse({ ...facilities[0], coordinates: { latitude: 91, longitude: 0 } }).success).toBe(false);
  expect(facilitySchema.safeParse({ ...facilities[0], phone: "112" }).success).toBe(false);
  expect(facilitySchema.safeParse({ ...facilities[4], verifiedOn: null }).success).toBe(false);
  expect(distanceKm(demoCenter, demoCenter)).toBe(0);
  expect(distanceKm(demoCenter, { latitude: 0, longitude: 1 })).toBeCloseTo(111.195, 2);
  expect(distanceKm({ latitude: 0, longitude: 179.9 }, { latitude: 0, longitude: -179.9 })).toBeCloseTo(22.239, 2);
  for (const urgency of ["URGENT", "EMERGENCY"] as const) {
    const ranked = rankFacilities(facilities, "fictional", demoCenter, urgency);
    expect(ranked.map((entry) => entry.facility.id)).toEqual(["demo-hospital", "demo-chc", "demo-phc", "demo-clinic"]);
    expect(ranked.map((entry) => entry.match)).toEqual(["documented", "documented", "uncertain", "mismatch"]);
    expect(ranked[3].distanceKm).toBeLessThan(ranked[0].distanceKm);
  }
  for (const urgency of ["SOON", "SELF_CARE", null] as const) {
    expect(rankFacilities(facilities, "fictional", demoCenter, urgency)[0].facility.id).toBe("demo-clinic");
  }
  const actual = rankFacilities(facilities, "published", manualLocations.shahdara, "EMERGENCY");
  expect(actual.map((entry) => entry.facility.id)).toEqual(["gtb", "safdarjung", "dsci"]);
  expect(actual[2].match).toBe("uncertain");
  expect(actual.every((entry) => entry.facility.provenance === "published")).toBe(true);
  expect(rankFacilities(facilities, "published", { latitude: 19, longitude: 72 }, "EMERGENCY")).toEqual([]);
  expect(rankFacilities(facilities, "published", { latitude: 100, longitude: 0 }, null)).toEqual([]);
  expect(rankFacilities(facilities, "fictional", null, null)).toEqual([]);
});

test("mobile navigation, fictional offline map and manual district directory", async ({ page }, info) => {
  const external: string[] = [];
  await page.route("https://**/*", (route) => { external.push(route.request().url()); return route.abort(); });
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/");
  if (info.project.name !== "desktop-1280") await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Facilities", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Find healthcare facilities" })).toBeVisible();
  await expect(cards(page)).toHaveCount(4);
  await expect(page.getByTestId("facility-map").locator(".nabz-facility-marker")).toHaveCount(4);
  await page.getByTestId("facility-map").locator('[title="Fictional Nova Hospital"]').click();
  await expect(page.getByTestId("selected-facility")).toHaveText("Fictional Nova Hospital");
  if (info.project.name === "desktop-1280") await capture(page, info, "facilities");
  await expect(card(page, "demo-phc").getByTestId("emergency-capability")).toHaveText("Unknown");
  await expect(card(page, "demo-phc").getByTestId("routine-hours")).toHaveText("Unknown");
  await expect(page.getByRole("link", { name: copy.directions.en })).toHaveCount(0);
  await page.getByRole("button", { name: copy.hideMap.en }).click();
  await expect(page.getByTestId("facility-map")).toHaveCount(0);
  await expect(cards(page)).toHaveCount(4);
  await published(page);
  await page.getByRole("combobox", { name: copy.manual.en }).selectOption("shahdara");
  await expect(cards(page).first()).toHaveAttribute("data-facility-id", "gtb");
  await expect(card(page, "dsci").getByTestId("emergency-capability")).toHaveText("Unknown");
  await expect(card(page, "dsci").getByTestId("emergency-hours")).toHaveText("Unknown");
  await expect(card(page, "gtb").getByRole("link", { name: copy.directions.en })).toHaveAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=28.6855%2C77.30801");
  await expect(page.getByTestId("facility-map")).toHaveCount(0);
  await page.getByRole("combobox", { name: copy.manual.en }).selectOption("other");
  await expect(page.getByRole("heading", { name: copy.noResults.en })).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByText("14416", { exact: true })).toBeVisible();
  await expect(page.getByText("112", { exact: true })).toBeVisible();
  expect(external).toEqual([]);
  await page.getByRole("combobox", { name: "Language" }).selectOption("hi");
  await expect(page.getByRole("heading", { name: copy.noResults.hi })).toBeVisible();
  await expect(page.getByText(copy.emergency.hi, { exact: true })).toBeVisible();
  await noOverflow(page);
});

test("consent, location denial, invalid coordinates and manual fallback", async ({ page }) => {
  await page.addInitScript(() => {
    let calls = 0;
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      getCurrentPosition(success: PositionCallback, error: PositionErrorCallback) {
        calls += 1;
        if (calls === 1) error({ code: 1 } as GeolocationPositionError);
        else if (calls === 2) success({ coords: { latitude: 91, longitude: 77 } } as GeolocationPosition);
        else window.addEventListener("test-location-response", () => {
          success({ coords: { latitude: 28.6855, longitude: 77.30801 } } as GeolocationPosition);
        }, { once: true });
      },
    } });
  });
  await page.goto("/facilities");
  await published(page);
  await locationRequest(page);
  await expect(page.getByRole("alert").filter({ hasText: copy.denied.en })).toBeVisible();
  await expect(cards(page)).toHaveCount(3);
  await locationRequest(page);
  await expect(page.getByRole("alert").filter({ hasText: copy.invalid.en })).toBeVisible();
  await page.getByRole("combobox", { name: copy.manual.en }).selectOption("shahdara");
  await expect(page.getByText(copy.invalid.en)).toHaveCount(0);
  await expect(cards(page).first()).toHaveAttribute("data-facility-id", "gtb");
  await locationRequest(page);
  await expect(page.getByText(copy.locating.en, { exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: copy.manual.en }).selectOption("other");
  await page.evaluate(async () => {
    window.dispatchEvent(new Event("test-location-response"));
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  await expect(page.getByRole("heading", { name: copy.noResults.en })).toBeVisible();
  await expect(page.getByText(copy.located.en, { exact: true })).toHaveCount(0);
});

test("device location is consented, rounded, cleared, and a distant location has no nearby results", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 19.076, longitude: 72.8777 });
  await page.goto("/facilities");
  await published(page);
  await expect(cards(page)).toHaveCount(3);
  await expect(page.getByText(copy.located.en, { exact: true })).toHaveCount(0);
  await locationRequest(page);
  await expect(page.getByText(copy.located.en, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: copy.noResults.en })).toBeVisible();
  await page.getByRole("button", { name: copy.clearLocation.en }).click();
  await expect(cards(page)).toHaveCount(3);
  await context.setGeolocation({ latitude: 28.6855, longitude: 77.30801 });
  await locationRequest(page);
  await expect(page.getByText(copy.located.en, { exact: true })).toBeVisible();
  await expect(cards(page).first()).toHaveAttribute("data-facility-id", "gtb");
  expect(await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]))).not.toMatch(/28\.69|77\.31|28\.6855|77\.30801/);
  await page.getByRole("button", { name: copy.clearLocation.en }).click();
  await expect(page.getByText(copy.located.en, { exact: true })).toHaveCount(0);
});

test("real map tile failure retains list, retry renders markers and attribution through controlled tiles", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 28.6855, longitude: 77.30801 });
  await page.route("https://tile.openstreetmap.org/**", (route) => route.abort("failed"));
  await page.goto("/facilities");
  await published(page);
  await locationRequest(page);
  await expect(page.getByText(copy.located.en, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: copy.loadMap.en }).click();
  await expect(page.getByText(copy.mapFailed.en)).toBeVisible();
  await expect(page.getByTestId("facility-map")).toHaveCount(0);
  await expect(cards(page)).toHaveCount(3);
  await page.unroute("https://tile.openstreetmap.org/**");
  const requests: { url: string; referer?: string; userAgent?: string }[] = [];
  // Controlled 1px PNG. Do not generate headless traffic to the community tile service.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII=", "base64");
  await page.route("https://tile.openstreetmap.org/**", async (route) => {
    const headers = await route.request().allHeaders();
    requests.push({ url: route.request().url(), referer: headers.referer, userAgent: headers["user-agent"] });
    await route.fulfill({ status: 200, contentType: "image/png", body: png });
  });
  await page.getByRole("button", { name: copy.loadMap.en }).click();
  const map = page.getByTestId("facility-map");
  await expect(map.locator(".nabz-facility-marker")).toHaveCount(3);
  await expect(map.locator(".nabz-location-marker")).toHaveAttribute("title", copy.located.en);
  await expect(map.getByRole("link", { name: "OpenStreetMap contributors" })).toBeVisible();
  await expect(page.getByText(copy.mapLoading.en)).toHaveCount(0);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.every(({ url, referer, userAgent }) => /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/.test(url)
    && referer?.startsWith("http://127.0.0.1:3001") && userAgent)).toBe(true);
  await page.getByRole("button", { name: copy.hideMap.en }).click();
  await expect(cards(page)).toHaveCount(3);
  await noOverflow(page);
});

test("actual emergency result opens finder with retained category and safety guidance", async ({ page }, info) => {
  await page.goto("/assessment");
  await page.getByRole("combobox", { name: translate("en", "ageLabel") }).selectOption("adult_18_64");
  await page.getByRole("checkbox", { name: translate("en", "consentCheck") }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: symptomLabel("severe_breathing_difficulty", "en"), exact: true }).click();
  await page.getByRole("button", { name: "Review symptoms" }).click();
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().endsWith("/api/triage/turn") && res.request().method() === "POST"),
    page.getByRole("button", { name: "Confirm and continue" }).click(),
  ]);
  expect(response.status()).toBe(200);
  expect(turnResponseSchema.parse(await response.json()).decision.final_urgency).toBe("EMERGENCY");
  await expect(page.getByTestId("urgency-result")).toHaveText("Emergency");
  await page.getByRole("link", { name: "Find healthcare facilities", exact: true }).click();
  await expect(page.getByTestId("facility-urgency")).toHaveText("Emergency");
  await expect(page.getByText(copy.emergency.en, { exact: true })).toBeVisible();
  await expect(cards(page).first()).toHaveAttribute("data-facility-id", "demo-hospital");
  await expect(card(page, "demo-clinic").getByTestId("facility-match")).toHaveText(copy.mismatch.en);
  await expect(card(page, "demo-phc").getByTestId("facility-match")).toHaveText(copy.uncertainMatch.en);
  await page.getByRole("link", { name: "Assessment result", exact: true }).click();
  await expect(page.getByTestId("urgency-result")).toHaveText("Emergency");
  await page.getByRole("button", { name: translate("en", "correctAnswers") }).click();
  await page.getByRole("radio", { name: "No", exact: true }).press("Space");
  await expect(page.getByRole("radio", { name: "No", exact: true })).toBeChecked();
  await page.route("**/api/triage/turn", (route) => route.abort("failed"), { times: 1 });
  await page.getByRole("button", { name: translate("en", "submitCorrection") }).click();
  await expect(page.getByRole("alert").filter({ hasText: translate("en", "failedRequest") })).toBeVisible();
  if (info.project.name !== "desktop-1280") await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Facilities", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: copy.unverified.en })).toBeVisible();
  await expect(page.getByTestId("facility-urgency")).toHaveCount(0);
  await expect(page.getByText(copy.emergency.en, { exact: true })).toBeVisible();
  await expect(page.getByText(copy.retained.en, { exact: false })).toBeVisible();
  await expect(cards(page).first()).toHaveAttribute("data-facility-id", "demo-hospital");
});
