import { expect, test } from "@playwright/test";

test.describe("Study bookmark picker search", () => {
  test("filters by title and topic, preserves selections, clears, shows empty state, and persists", async ({ page }) => {
    await page.goto("/study");
    await page.locator("summary", { hasText: "Choose exercises to bookmark" }).click();

    const searchInput = page.getByLabel("Search exercises by title or topic");
    await expect(searchInput).toBeVisible();

    // Filter by title with surrounding spaces and mixed case
    await searchInput.fill("  exact budget  ");
    const checkboxes = page.locator("details ul input[type='checkbox']");
    await expect(checkboxes).toHaveCount(1);
    await expect(page.locator("details ul")).toContainText("Find a pair within the exact budget");

    // Select the filtered exercise
    await checkboxes.first().check();
    await expect(page.getByRole("heading", { name: "Saved exercises (1)" })).toBeVisible();

    // Filter by topic
    await searchInput.fill("networks");
    await expect(page.locator("details ul")).toContainText("Networks");

    // No matches state
    await searchInput.fill("nonexistent-xyz-topic");
    await expect(page.getByRole("status")).toContainText("nonexistent-xyz-topic");

    // Clear search and verify previously selected hidden item is still checked
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(searchInput).toHaveValue("");
    const pairBudgetCheckbox = page
      .locator("details label", { hasText: "Find a pair within the exact budget" })
      .locator("input[type='checkbox']");
    await expect(pairBudgetCheckbox).toBeChecked();

    // Persistence after reload
    await page.reload();
    await expect(page.getByRole("heading", { name: "Saved exercises (1)" })).toBeVisible();
    await page.locator("summary", { hasText: "Choose exercises to bookmark" }).click();
    await expect(
      page.locator("details label", { hasText: "Find a pair within the exact budget" }).locator("input[type='checkbox']"),
    ).toBeChecked();
  });
});
