import { expect, test } from "@playwright/test";

const tracks = [
  { slug: "dsa", accent: "rgb(147, 197, 253)" },
  { slug: "aptitude", accent: "rgb(216, 180, 254)" },
  { slug: "cs-fundamentals", accent: "rgb(134, 239, 172)" },
] as const;

for (const width of [360, 1280] as const) {
  for (const { slug, accent } of tracks) {
    test(`track ${slug} provides an accessible return to home at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const card = page.locator(`a.track-${slug}`);
      await card.click();
      await expect(page).toHaveURL(new RegExp(`/tracks/${slug}$`));

      const homeLink = page.getByRole("link", { name: "Back to home", exact: true });
      await expect(homeLink).toBeVisible();
      await expect(homeLink).toHaveAttribute("href", "/");
      const icon = homeLink.locator("svg");
      await expect(icon).toBeVisible();
      await expect(icon).toHaveAttribute("aria-hidden", "true");
      await expect(icon).toHaveCSS("color", accent);
      const box = await homeLink.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Learning tracks" })).toHaveAttribute("href", "/tracks");

      if (width === 1280) {
        await homeLink.focus();
        await expect(homeLink).toBeFocused();
        await page.keyboard.press("Tab");
        await page.keyboard.press("Shift+Tab");
        await expect(homeLink).toBeFocused();
        await expect(homeLink).toHaveCSS("outline-width", "3px");
        await page.keyboard.press("Enter");
      } else {
        await homeLink.click();
      }
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole("region", { name: "Choose your learning track" })).toBeVisible();
    });
  }
}
