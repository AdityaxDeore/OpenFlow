import { expect, test, type Page } from "@playwright/test";

const headerLinks = [
  { name: "OpenFlow", href: "/" },
  { name: "Learn", href: "/tracks" },
  { name: "Practice", href: "/dashboard" },
  { name: "Mock", href: "/mock" },
  { name: "Study tools", href: "/study" },
  {
    name: "Contribute",
    href: "https://github.com/ali0786mehdi/OpenFlow/blob/main/CONTRIBUTING.md",
  },
];

async function expectHeader(page: Page, viewportWidth: number) {
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeVisible();

  for (const { name, href } of headerLinks) {
    const link = nav.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
    const box = await link.boundingBox();
    expect(box, `${name} should have a bounding box`).not.toBeNull();
    // Tap targets are at least 44px tall without wrapping a label onto two lines.
    expect(box!.height, `${name} tap target height`).toBeGreaterThanOrEqual(44);
    expect(box!.height, `${name} should stay on one line`).toBeLessThanOrEqual(45);
    expect(box!.x, `${name} left edge`).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width, `${name} right edge`).toBeLessThanOrEqual(viewportWidth);
  }

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );
  expect(overflow, "page should not overflow horizontally").toBe(true);
}

test("site header keeps destinations and 44px tap targets on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expectHeader(page, 1280);

  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const learn = nav.getByRole("link", { name: "Learn", exact: true });
  await learn.focus();
  await expect(learn).toBeFocused();
  const outline = await learn.evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  expect(outline.style).toBe("solid");
  expect(outline.width).toBe("3px");
});

test("site header wraps cleanly with 44px tap targets at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expectHeader(page, 360);
});

test("skip navigation stays first and keyboard visible", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip navigation" });
  await expect(skip).toBeFocused();
  await expect(skip).toHaveAttribute("href", "#content");
  await expect(skip).toBeVisible();
  const box = await skip.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});
