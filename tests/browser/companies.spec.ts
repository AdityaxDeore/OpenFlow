import { expect, test } from "@playwright/test";
import { guides } from "../../app/companies/guides";
import { getExerciseById } from "../../lib/catalog";

test("all company exercise references, sources and answer keys are valid", () => {
  expect(new Set(guides.map(g => g.slug)).size).toBe(4);
  for (const guide of guides) {
    expect(new URL(guide.url).protocol).toBe("https:");
    expect(new Set(guide.exercises).size).toBe(6);
    for (const id of guide.exercises) expect(getExerciseById(id)).toBeDefined();
    expect(guide.questions).toHaveLength(4);
    for (const [, options, answer, explanation] of guide.questions) {
      expect(new Set(options).size).toBe(4);
      expect(options[answer]).toBeTruthy();
      expect(explanation.length).toBeGreaterThan(20);
    }
  }
});

test("mobile guide navigation, refresh, scoring and independent rounds", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/tracks");
  await page.getByRole("link", { name: /Explore company guides/ }).click();
  await page.getByRole("link", { name: /TCS/ }).click();
  await expect(page.locator('main a[href^="/practice/"]')).toHaveCount(6);
  await page.getByRole("button", { name: "Start practice round" }).click();
  await page.getByRole("radio", { name: "480", exact: true }).check();
  await page.reload();
  await expect(page.getByRole("radio", { name: "480", exact: true })).toBeChecked();
  await page.getByRole("radio", { name: "6 minutes" }).check();
  await page.getByRole("button", { name: "Submit round" }).click();
  await expect(page.getByText("Submitted · 1 / 4 correct · 2 skipped")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/companies/infosys");
  await expect(page.getByRole("button", { name: "Start practice round" })).toBeVisible();
  await page.goto("/companies/tcs");
  await page.getByRole("button", { name: "Retake round" }).click();
  await expect(page.getByText(/4 unanswered/)).toBeVisible();
});

test("round expires and stays locked after refresh", async ({ page }) => {
  await page.clock.install();
  await page.goto("/companies/accenture");
  await page.getByRole("button", { name: "Start practice round" }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Clear choice" }).click();
  const beforeExpiry = await page.evaluate(() => Date.now());
  await page.clock.fastForward(361_000);
  await expect(page.getByText(/Time expired/)).toBeVisible();
  await page.clock.setSystemTime(beforeExpiry);
  await page.reload();
  await expect(page.getByText(/0 \/ 4 correct · 4 skipped/)).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await page.getByRole("link", { name: "Return to study tools" }).click();
  await expect(page.getByRole("link", { name: "Practise company rounds" })).toHaveAttribute("href", "/companies");
});

test("blocked tab storage still permits practice", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", { get() { throw new Error("blocked"); } });
  });
  await page.goto("/companies/capgemini");
  await page.getByRole("button", { name: "Start practice round" }).click();
  await expect(page.getByText(/Tab storage unavailable/)).toBeVisible();
  await page.getByRole("button", { name: "Submit round" }).click();
  await expect(page.getByText(/Submitted · 0/)).toBeVisible();
});
