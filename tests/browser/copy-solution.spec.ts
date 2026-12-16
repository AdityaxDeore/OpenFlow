import { expect, test } from "@playwright/test";

test.describe("Practice copy Python solution", () => {
  test("copies exact solution with accessible feedback and does not mark solved", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __copiedText?: string }).__copiedText = "";
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            (window as unknown as { __copiedText?: string }).__copiedText = text;
          },
        },
      });
    });

    await page.goto("/practice/pair-budget");
    await page.locator("summary", { hasText: "Python solution and complexity" }).click();

    const copyBtn = page.getByRole("button", { name: "Copy Python solution" });
    await expect(copyBtn).toBeVisible();
    await copyBtn.click();

    await expect(page.getByRole("status")).toContainText("Copied Python solution to clipboard.");
    const copiedText = await page.evaluate(() => (window as unknown as { __copiedText?: string }).__copiedText ?? "");
    expect(copiedText).toContain("def solve(");
    expect(copiedText).toContain("\n");

    // Confirm copying does not mark the drill as solved
    await expect(page.getByRole("button", { name: "Mark self-solved" })).toBeVisible();
  });

  test("shows manual-copy guidance when clipboard access is rejected", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error("Permission denied");
          },
        },
      });
    });

    await page.goto("/practice/pair-budget");
    await page.locator("summary", { hasText: "Python solution and complexity" }).click();

    await page.getByRole("button", { name: "Copy Python solution" }).click();
    await expect(page.getByRole("status")).toContainText("Clipboard access is unavailable.");
  });

  test("is absent on MCQ exercises", async ({ page }) => {
    await page.goto("/practice/http-401-vs-403");
    await expect(page.getByRole("button", { name: "Copy Python solution" })).toHaveCount(0);
  });
});
