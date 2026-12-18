import { expect, test } from "@playwright/test";
import { quizzes } from "../../lib/catalog";
import { notebookPrefix, parseEntry } from "../../app/mistakes/entries";
import { REVIEW_QUEUE_STORAGE_KEY } from "../../lib/review-queue";

test("notebook storage is scoped and rejects damaged records", () => {
  expect(notebookPrefix()).not.toBe(notebookPrefix("sample"));
  expect(notebookPrefix("a")).not.toBe(notebookPrefix("b"));
  expect(parseEntry("{")).toBeNull();
  expect(parseEntry(JSON.stringify({ category: "Other", note: 5, resolved: false }))).toBeNull();
});

test("a missed quiz can be classified, retried, resolved and deleted", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const q = quizzes[0];
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/practice/" + q.id);
  await page.getByRole("radio").nth((q.answer + 1) % q.options.length).check();
  await button("Check answer").click();
  await page.getByRole("link", { name: "Mistake notebook" }).click();
  await expect(page.getByText("1 open")).toBeVisible();
  await button("Log mistake").click();
  await page.getByLabel("Mistake type").selectOption("Calculation");
  await page.locator("textarea").fill("Convert minutes to hours first");
  await button("Save mistake").click();
  await expect(page.getByText("1 saved")).toBeVisible();
  await page.getByRole("link", { name: q.title, exact: true }).click();
  await button("Try again").click();
  await page.getByRole("radio").nth(q.answer).check();
  await button("Check answer").click();
  await expect(page.getByRole("heading", { name: "Correct", exact: true })).toBeVisible();
  await page.goto("/study");
  await page.getByRole("link", { name: "Mistake notebook" }).click();
  await page.getByLabel("Category").selectOption("Calculation");
  await page.getByLabel("Search notebook").fill("minutes");
  await button("Mark resolved").click();
  await expect(page.getByText("1 resolved")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.reload();
  await button("Reopen").click();
  await button("Delete note").click();
  await button("Confirm deletion").click();
  await expect(page.getByText("0 saved")).toBeVisible();
});

test("guest integration preserves a scheduled exercise and rejects damaged queues", async ({ page }) => {
  await page.goto("/practice/pair-budget");
  const add = page.getByRole("button", { name: "Add to review queue" });
  await add.click();
  await expect(page.getByText("Added for review today.")).toBeVisible();
  await add.click();
  await expect(page.getByText(/Already scheduled for/)).toBeVisible();
  const raw = await page.evaluate(key => localStorage.getItem(key), REVIEW_QUEUE_STORAGE_KEY);
  expect(JSON.parse(raw!).entries).toHaveLength(1);
  await page.goto("/study");
  await expect(page.getByRole("region", { name: "Guest review queue" }).locator('a[href="/practice/pair-budget"]')).toBeVisible();
  await page.goto("/practice/pair-budget");
  await page.evaluate(key => localStorage.setItem(key, "broken"), REVIEW_QUEUE_STORAGE_KEY);
  await add.click();
  await expect(page.getByText(/No changes made/)).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), REVIEW_QUEUE_STORAGE_KEY)).toBe("broken");
});

test("a stale draft cannot overwrite another tab's correction", async ({ page, context }) => {
  await page.goto("/practice/pair-budget");
  await page.getByRole("button", { name: "Log mistake" }).click();
  await page.locator("textarea").fill("My unsaved draft");
  const other = await context.newPage();
  await other.goto("/practice/pair-budget");
  await other.getByRole("button", { name: "Log mistake" }).click();
  await other.locator("textarea").fill("Newer correction");
  await other.getByRole("button", { name: "Save mistake" }).click();
  await expect(other.getByText("Newer correction")).toBeVisible();
  await page.getByRole("button", { name: "Save mistake" }).click();
  await expect(page.getByText(/changed in another tab/)).toBeVisible();
  await expect(page.locator("textarea")).toHaveValue("My unsaved draft");
  await page.getByRole("button", { name: "Load latest note" }).click();
  await expect(page.getByText("Newer correction")).toBeVisible();
});

test("failed writes retain the draft for retry", async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("openflow.mistakes.")) throw new Error("quota");
      write.call(this, key, value);
    };
  });
  await page.goto("/practice/pair-budget");
  await page.getByRole("button", { name: "Log mistake" }).click();
  await page.locator("textarea").fill("Keep this");
  await page.getByRole("button", { name: "Save mistake" }).click();
  await expect(page.getByText(/Could not save/)).toBeVisible();
  await expect(page.locator("textarea")).toHaveValue("Keep this");
});
