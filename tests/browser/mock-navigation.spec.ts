import { expect, test, type Page } from "@playwright/test";
import aptitude from "../../generated/aptitude.json";
import cs from "../../generated/cs.json";

async function startMock(page: Page) {
  await page.goto("/mock");
  await page.getByRole("button", { name: "Begin mock" }).click();
  await expect(page.getByText("Time remaining")).toBeVisible();
}

test("mock question navigation jumps to questions and tracks answered state", async ({ page }) => {
  await startMock(page);

  const nav = page.getByRole("navigation", { name: "Mock questions" });
  await expect(nav.getByRole("link")).toHaveCount(6);
  await expect(nav.getByRole("link", { name: /3\s*, not answered/ })).toHaveAttribute(
    "href",
    "#mock-question-3",
  );
  await expect(nav.getByText("0 of 6 answered")).toBeVisible();

  // Jumping via the nav targets the existing question section in place.
  await nav.getByRole("link", { name: /3\s*, not answered/ }).click();
  await expect(page).toHaveURL(/#mock-question-3$/);
  const third = page.locator("#mock-question-3");
  await expect(third).toBeVisible();
  const top = await third.evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);

  // Answering flips the nav and option active indicators, timer untouched.
  const firstOption = page.locator(".mock-item").first().locator(".option").first();
  await firstOption.locator('input[type="radio"]').check();
  await expect(firstOption).toHaveClass(/is-selected/);
  await expect(nav.getByRole("link", { name: /^1\s*, answered$/ })).toHaveClass(/is-answered/);
  await expect(nav.getByRole("link", { name: /2\s*, not answered/ })).not.toHaveClass(/is-answered/);
  await expect(nav.getByText("1 of 6 answered")).toBeVisible();
  await expect(page.getByText("Time remaining")).toBeVisible();

  // Keyboard focus lands on nav controls with the shared focus outline.
  await page.reload();
  await expect(page.getByText("Time remaining")).toBeVisible();
  const fourth = nav.getByRole("link", { name: /4\s*, not answered/ });
  for (let i = 0; i < 20; i++) {
    if (await fourth.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(fourth).toBeFocused();
  const outlineWidth = await fourth.evaluate((el) => getComputedStyle(el).outlineWidth);
  expect(outlineWidth).toBe("3px");

  // Existing submission behaviour is preserved.
  await page.getByRole("button", { name: "Finish and review" }).click();
  await expect(page.getByRole("heading", { name: /Your score/ })).toBeVisible();
  await expect(page.locator(".mock-item").first().getByText(/Your answer/)).toBeVisible();
});

test("mock navigation has no horizontal overflow at 360px or desktop width", async ({ page }) => {
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/mock");
    await page.evaluate(() => sessionStorage.clear());
    await startMock(page);
    await expect(
      page.getByRole("navigation", { name: "Mock questions" }).getByRole("link"),
    ).toHaveCount(6);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
});

test("restore rejects unbalanced mocks and impossible deadlines but keeps expired attempts", async ({ page }) => {
  await page.goto("/mock");
  await expect(page.getByRole("button", { name: "Begin mock" })).toBeVisible();
  const balanced = [...aptitude.slice(0, 3), ...cs.slice(0, 3)].map(q => q.id);
  const unbalanced = [...aptitude.slice(0, 4), ...cs.slice(0, 2)].map(q => q.id);
  async function restore(ids: string[], end: number) {
    await page.evaluate(session => {
      sessionStorage.setItem("openflow.mock.v1", JSON.stringify(session));
    }, { ids, end, answers: {}, finished: false });
    await page.reload();
  }
  await restore(unbalanced, Date.now() + 60000);
  await expect(page.getByRole("button", { name: "Begin mock" })).toBeVisible();
  await restore(balanced, Date.now() + 3600000);
  await expect(page.getByRole("button", { name: "Begin mock" })).toBeVisible();
  await restore(balanced, Date.now() - 1000);
  await expect(page.getByRole("button", { name: "Retry 6 missed" })).toBeVisible();
});
