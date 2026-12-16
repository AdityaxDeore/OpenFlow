import { expect, test } from "@playwright/test";

for (const width of [360, 1280]) {
  test(`homepage practice and mock actions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("branded-loader")).toHaveCount(0);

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

test("the hero avoids automatic motion and fits narrow screens", async ({ page }) => {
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
  expect(await art.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  await expect(art).not.toHaveAttribute("style", /--x/);
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`logo and answer reveal track the mouse together with ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 1633, height: 821 });
    await page.goto("/");
    const hero = page.getByRole("region", { name: "Get ready for placements." });
    const field = hero.locator(':scope > [aria-hidden="true"]');
    const mark = field.locator(":scope > svg");
    const answers = field.locator(":scope > div > div").last();
    await expect(async () => {
      await page.mouse.move(1000, 200);
      await expect(hero).toHaveCSS("cursor", "none", { timeout: 250 });
    }).toPass({ timeout: 5000 });

    for (const [x, y] of [[1060, 220], [1460, 630], [920, 480]]) {
      await page.mouse.move(x, y);
      const box = (await mark.boundingBox())!;
      expect(box.x + box.width / 2).toBeCloseTo(x, 0);
      expect(box.y + box.height / 2).toBeCloseTo(y, 0);
      const origin = (await answers.boundingBox())!;
      const mask = await answers.evaluate(el => getComputedStyle(el).maskImage);
      expect(mask).toContain(`at ${x - origin.x}px ${y - origin.y}px`);
    }
    if (reducedMotion === "reduce") {
      expect(await field.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
    }
    await page.mouse.move(60, 20);
    await expect(hero).not.toHaveCSS("cursor", "none");
  });
}

test("the OpenFlow mark follows the mouse over hero text and links only", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Get ready for placements." });
  const mark = hero.locator(':scope > [aria-hidden="true"] > svg');
  await expect(page.locator("header .brand svg circle")).toHaveCount(3);
  await expect(mark.locator("circle")).toHaveCount(3);
  await expect(async () => {
    await page.mouse.move(230, 290);
    await expect(hero).toHaveCSS("cursor", "none", { timeout: 250 });
  }).toPass({ timeout: 5000 });
  for (const [x, y] of [[1100, 330], [180, 280]]) {
    await page.mouse.move(x, y);
    const box = (await mark.boundingBox())!;
    expect(box.x + box.width / 2).toBeCloseTo(x, 0);
    expect(box.y + box.height / 2).toBeCloseTo(y, 0);
  }
  await page.evaluate(() => window.scrollTo(0, 100));
  await expect.poll(async () => {
    const box = (await mark.boundingBox())!;
    return box.y + box.height / 2;
  }).toBeCloseTo(280, 0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(80, 20);
  await expect(hero).not.toHaveCSS("cursor", "none");
  const mock = hero.getByRole("link", { name: "8-minute mock" });
  await mock.hover();
  await expect(mark).toHaveCSS("width", "32px");
  await expect(mock).toHaveCSS("cursor", "none");
  await mock.click();
  await expect(page).toHaveURL(/\/mock$/);
});
