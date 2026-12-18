import { expect, test } from "@playwright/test";
import { questions, report, restore, start, transition } from "../../app/readiness/engine";

test("diagnostic form, scoring, recovery and deadline", () => {
  expect(new Set(questions.map(q => q.prompt)).size).toBe(30);
  const blank = start(100);
  expect(blank.end).toBe(100 + 35 * 60_000);
  expect(report(blank.answers).groups.map(g => g.total)).toEqual([5, 10, 5, 10]);
  expect(report(blank.answers).skipped).toBe(30);
  const full = report(questions.map(q => q.answer));
  expect(full.correct).toBe(30);
  expect(full.priorities).toHaveLength(0);
  for (const value of [-1, 0.5, questions[0].options.length]) {
    expect(transition(blank, { type: "pick", value }, 200)).toBe(blank);
  }
  const saved = transition(blank, { type: "pick", value: 1 }, 200);
  expect(restore(JSON.stringify(saved), 300)).toEqual(saved);
  expect(restore("broken", 300)).toBeNull();
  expect(restore(JSON.stringify({ ...saved, answers: Array(30).fill(4) }), 300)).toBeNull();
  expect(transition(saved, { type: "pick", value: 2 }, saved.end)).toEqual({ ...saved, status: "expired" });
});

test("navigate, restore, review skipped questions and retake on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("link", { name: "Readiness", exact: true }).click();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Start assessment").click();
  await page.getByRole("radio").nth(1).check();
  await button("Next").click();
  await page.getByRole("radio").first().check();
  await page.reload();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await button("Question 1, answered").click();
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  await button("Review and submit").click();
  await expect(page.getByText(/28 unanswered/)).toBeVisible();
  await button("Keep working").click();
  await button("Review and submit").click();
  await button("Confirm submission").click();
  await expect(page.getByText("1 correct · 1 incorrect · 28 skipped")).toBeVisible();
  await expect(page.locator("main details")).toHaveCount(30);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your assessment report" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await button("Retake assessment").click();
  await expect(page.getByText("0 of 30 answered")).toBeVisible();
});

test("expired session grades automatically without touching mock state", async ({ page }) => {
  await page.goto("/readiness");
  await page.evaluate(() => {
    sessionStorage.setItem("openflow.readiness.v1:guest", JSON.stringify({
      end: Date.now() - 1, index: 1, answers: Array(30).fill(null), status: "active",
    }));
    sessionStorage.setItem("openflow.mock.v1", "unchanged");
  });
  await page.reload();
  await expect(page.getByText(/Time expired/)).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("openflow.mock.v1"))).toBe("unchanged");
});

test("blocked storage still allows an in-memory attempt", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", { get() { throw new Error("blocked"); } });
  });
  await page.goto("/readiness");
  await page.getByRole("button", { name: "Start assessment" }).click();
  await expect(page.getByText(/Storage unavailable/)).toBeVisible();
  await page.getByRole("radio").first().check();
  await expect(page.getByText("1 of 30 answered")).toBeVisible();
});

test("the running timer locks answers at the deadline", async ({ page }) => {
  await page.clock.install();
  await page.goto("/readiness");
  await page.getByRole("button", { name: "Start assessment" }).click();
  await page.getByRole("radio").nth(1).check();
  await page.clock.fastForward(35 * 60_000 + 1000);
  await expect(page.getByText(/Time expired/)).toBeVisible();
  await expect(page.getByText("1 correct · 0 incorrect · 29 skipped")).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
});

test("a temporary storage failure retries the latest answer on focus", async ({ page }) => {
  await page.goto("/study");
  await expect(page.getByRole("link", { name: "continue your saved roadmap" })).toHaveAttribute("href", "/roadmap");
  await page.getByRole("link", { name: "Check placement readiness" }).click();
  await page.getByRole("button", { name: "Start assessment" }).click();
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("openflow.readiness.") && !document.body.dataset.recovered) {
        throw new Error("temporarily blocked");
      }
      save.call(this, key, value);
    };
  });
  await page.getByRole("radio").first().check();
  await expect(page.getByText(/Storage unavailable/)).toBeVisible();
  await page.getByRole("radio").nth(1).check();
  await page.evaluate(() => {
    document.body.dataset.recovered = "true";
    window.dispatchEvent(new Event("focus"));
  });
  await expect(page.getByText(/Storage unavailable/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
});
