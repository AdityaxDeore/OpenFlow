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
    await practice.focus();
    await page.keyboard.press("Tab");
    await expect(mock).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/mock$/);
  });
}

test("the hero stays still with reduced motion and fits narrow screens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Get ready for placements." });
  const art = hero.locator(':scope > [aria-hidden="true"]');
  await expect(art).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(hero.getByRole("heading")).toBeVisible();
    expect(await hero.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await page.mouse.move(1200, 310);
  expect(await art.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  await expect(art).not.toHaveAttribute("style", /--x/);
});
