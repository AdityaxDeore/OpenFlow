import { expect, test, type Page } from "@playwright/test";

const track = (page: Page) => page.getByRole("combobox", { name: "Track" });
const search = (page: Page) => page.getByRole("searchbox", { name: "Find an exercise" });
const missed = (page: Page) => page.getByRole("checkbox", { name: "Missed questions" });
const budget = (page: Page) => page.getByRole("link", { name: /Find a pair within the exact budget/ });

async function openGuestLibrary(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByText(/Progress saved in this browser/)).toHaveText(/^\d+ of/);
}

test("applies shared URL filters on the first render", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("/dashboard?track=DSA&q=budget&missed=0");
    await expect(track(page)).toHaveValue("DSA");
    await expect(search(page)).toHaveValue("budget");
    await expect(missed(page)).not.toBeChecked();
    await expect(budget(page)).toBeVisible();
    await expect(page.locator(".list li")).toHaveCount(1);
  } finally {
    await context.close();
  }
});

test("hydrates a shared missed-question link using this browser's answers", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("openflow.practice.v1", JSON.stringify({ "restored-price": 0, "joint-work": 0 })),
  );
  await page.goto("/dashboard?track=Aptitude&q=original+price&missed=1");
  await expect(track(page)).toHaveValue("Aptitude");
  await expect(search(page)).toHaveValue("original price");
  await expect(missed(page)).toBeChecked();
  await expect(page.getByRole("link", { name: /Recover the original price.*Review/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Combine two work rates/ })).toHaveCount(0);
});

test("takes first repeated values and falls back for invalid filters", async ({ page }) => {
  await page.goto("/dashboard?track=DSA&track=Aptitude&q=budget&q=price&missed=0&missed=1");
  await expect(track(page)).toHaveValue("DSA");
  await expect(search(page)).toHaveValue("budget");
  await expect(missed(page)).not.toBeChecked();
  await expect(budget(page)).toBeVisible();

  await page.goto("/dashboard?track=unknown&track=DSA&missed=y&q=" + "x".repeat(130));
  await expect(track(page)).toHaveValue("All");
  await expect(search(page)).toHaveValue("x".repeat(120));
  await expect(missed(page)).not.toBeChecked();
  await expect(page.locator(".list li")).toHaveCount(0);
});

test("normalizes search and preserves unrelated parameters and fragments", async ({ page }) => {
  await openGuestLibrary(page, "/dashboard?ref=workshop&ref=home&campaign=invite#results");
  await track(page).selectOption("DSA");
  await search(page).fill("  BUDGET   hAsH    Easy  ");
  await expect(budget(page)).toBeVisible();
  await expect(page.locator(".list li")).toHaveCount(1);
  let url = new URL(page.url());
  expect(url.searchParams.get("q")).toBe("BUDGET   hAsH    Easy");
  expect(url.searchParams.get("track")).toBe("DSA");
  expect(url.searchParams.getAll("ref")).toEqual(["workshop", "home"]);
  expect(url.searchParams.get("campaign")).toBe("invite");
  expect(url.hash).toBe("#results");

  await missed(page).check();
  await search(page).fill("  ");
  await expect.poll(() => new URL(page.url()).searchParams.has("q")).toBe(false);
  url = new URL(page.url());
  expect(url.searchParams.has("q")).toBe(false);
  expect(url.searchParams.get("missed")).toBe("1");
  expect(url.searchParams.getAll("ref")).toEqual(["workshop", "home"]);
  expect(url.hash).toBe("#results");
});

test("Back and Forward restore filter state with no per-keystroke history entries", async ({ page }) => {
  await openGuestLibrary(page, "/dashboard?ref=history");
  await track(page).selectOption("DSA");
  await search(page).fill("bud");
  await search(page).fill("budget");
  await missed(page).check();

  await page.goBack();
  await expect(track(page)).toHaveValue("DSA");
  await expect(search(page)).toHaveValue("budget");
  await expect(missed(page)).not.toBeChecked();
  await expect(budget(page)).toBeVisible();

  await page.goBack();
  await expect(track(page)).toHaveValue("All");
  await expect(search(page)).toHaveValue("");
  await expect(page).toHaveURL(/\/dashboard\?ref=history$/);

  await page.goForward();
  await expect(search(page)).toHaveValue("budget");
  await expect(missed(page)).not.toBeChecked();

  await page.goForward();
  await expect(search(page)).toHaveValue("budget");
  await expect(missed(page)).toBeChecked();
});
