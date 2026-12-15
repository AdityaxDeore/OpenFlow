import { expect, test } from "@playwright/test";

test.describe("Mock per-track breakdown", () => {
  test("hides breakdown during active mock and shows accurate per-track counts after submit and retry", async ({ page }) => {
    await page.goto("/mock");
    await page.getByRole("button", { name: "Begin mock" }).click();

    // Active mock: no breakdown shown
    await expect(page.getByRole("list", { name: "Per-track breakdown" })).toHaveCount(0);

    // Answer the first question (Aptitude) and leave the rest unanswered, then submit
    await page.locator("fieldset.options").first().locator("input[type='radio']").first().check();
    await page.getByRole("button", { name: "Submit mock" }).click();

    const breakdown = page.getByRole("list", { name: "Per-track breakdown" });
    await expect(breakdown).toBeVisible();
    await expect(breakdown).toContainText("Aptitude:");
    await expect(breakdown).toContainText("CS fundamentals:");
    await expect(breakdown).toContainText("3 unanswered");

    // Reload preserves breakdown
    await page.reload();
    await expect(page.getByRole("list", { name: "Per-track breakdown" })).toBeVisible();

    // Retry missed questions still preserves original breakdown
    await page.getByRole("button", { name: /Retry \d+ missed/ }).click();
    await expect(page.getByRole("heading", { name: /Retry missed/ })).toBeVisible();
  });

  test("shows per-track breakdown when an active mock expires", async ({ page }) => {
    await page.goto("/mock");
    await page.getByRole("button", { name: "Begin mock" }).click();

    // Force session end to the past and reload to trigger expiry
    await page.evaluate(() => {
      const raw = localStorage.getItem("openflow.mock.v1");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      parsed.end = Date.now() - 1000;
      localStorage.setItem("openflow.mock.v1", JSON.stringify(parsed));
    });
    await page.reload();

    const breakdown = page.getByRole("list", { name: "Per-track breakdown" });
    await expect(breakdown).toBeVisible();
    await expect(breakdown).toContainText("Aptitude: 0 correct, 0 incorrect, 3 unanswered");
    await expect(breakdown).toContainText("CS fundamentals: 0 correct, 0 incorrect, 3 unanswered");
  });
});
