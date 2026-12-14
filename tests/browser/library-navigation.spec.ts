import { expect, test, type Page } from "@playwright/test";
import dsa from "../../generated/dsa.json";

const firstDrill = dsa[0];

const exerciseLinks = (page: Page) => page.locator(".list li a");

test("opens an exercise from the library with a click", async ({ page }) => {
  await page.goto("/dashboard?track=DSA&q=budget");
  const link = page.getByRole("link", { name: /Find a pair within the exact budget/ });
  await expect(link).toBeVisible();
  await link.click();
  // The dev server compiles the exercise route on first request, so allow time.
  await page.waitForURL(/\/practice\/pair-budget$/, { timeout: 30000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Find a pair within the exact budget/);
});

test("opens an exercise with the keyboard", async ({ page }) => {
  await page.goto("/dashboard?track=DSA&q=budget");
  const link = page.getByRole("link", { name: /Find a pair within the exact budget/ });
  // Native anchor: focus it and press Enter, no mouse involved.
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/practice\/pair-budget$/, { timeout: 30000 });
});

test("does not prefetch an exercise route from the library list", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.includes("_rsc=") && url.includes("/practice/")) requested.push(url);
  });

  await page.goto("/dashboard");
  await expect(exerciseLinks(page).first()).toBeVisible();
  // Give the client enough time to decide about prefetching.
  await page.waitForTimeout(2000);

  expect(requested, "practice routes must not be prefetched from the library list").toEqual([]);
  // The list still renders every exercise as a normal link.
  await expect(exerciseLinks(page).first()).toHaveAttribute("href", new RegExp(`/practice/${firstDrill.id}$`));
});
