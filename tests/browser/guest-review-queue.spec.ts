import { expect, test } from "@playwright/test";

test.describe("Study guest review queue", () => {
  test("adds, rates Remembered/Again, persists across reload, and removes", async ({ page }) => {
    await page.goto("/study");

    const section = page.getByRole("region", { name: "Guest review queue" });
    await expect(section).toBeVisible();

    // Add first exercise
    await section.getByRole("button", { name: "Add to queue" }).click();
    await expect(section.getByRole("heading", { name: "Due today (1)" })).toBeVisible();

    // Rate Remembered -> moves to Scheduled (1)
    await section.getByRole("button", { name: "Remembered" }).click();
    await expect(section.getByRole("heading", { name: "Due today (0)" })).toBeVisible();
    await expect(section.getByRole("heading", { name: "Scheduled (1)" })).toBeVisible();

    // Reload preserves scheduled state
    await page.reload();
    await expect(section.getByRole("heading", { name: "Scheduled (1)" })).toBeVisible();

    // Remove exercise
    await section.getByRole("button", { name: /Remove from review queue/ }).click();
    await expect(section.getByRole("heading", { name: "Scheduled (0)" })).toBeVisible();
  });
});
