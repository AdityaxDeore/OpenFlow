import { expect, test } from "@playwright/test";

for (const width of [360, 1280]) {
  test(`homepage practice and mock actions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");

    const main = page.getByRole("main");
    const practice = main.getByRole("link", { name: "Start practising" });
    const mock = main.getByRole("link", { name: "8-minute mock" });

    await expect(practice).toHaveAttribute("href", "/dashboard");
    await expect(mock).toHaveAttribute("href", "/mock");

    await practice.scrollIntoViewIfNeeded();
    await practice.focus();
    await page.keyboard.press("Tab");

    await expect(mock).toBeFocused();
    await mock.click();

    await expect(page).toHaveURL(/\/mock$/);
  });
}
