import { expect, test } from "@playwright/test";
import { quizzes } from "../../lib/catalog";
import { achievements, dayNumber, parseEvidence, prefix, readHistory, recordQuiz, streaks } from "../../app/achievements/rules";

test("streaks use calendar days, deduplicate dates and expire after a missed day", () => {
  const first = dayNumber(new Date(2024, 1, 28, 23, 59));
  const last = dayNumber(new Date(2024, 2, 1, 0, 1));
  expect(last - first).toBe(2);
  const days = [last, first, first + 1, first, first - 5];
  expect(streaks(days, last + 1)).toEqual({ best: 3, current: 3 });
  expect(streaks(days, last + 2)).toEqual({ best: 3, current: 0 });
  expect(streaks([], last)).toEqual({ best: 0, current: 0 });
});

test("history is per learner and awards one correction per distinct quiz", () => {
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
  const guest = prefix();
  const [q] = quizzes;
  const wrong = (q.answer + 1) % q.options.length;
  recordQuiz(store, guest, q.id, wrong, 100);
  recordQuiz(store, guest, q.id, q.answer, 101);
  recordQuiz(store, guest, q.id, wrong, 102);
  recordQuiz(store, guest, q.id, q.answer, 103);
  expect(readHistory(store, prefix("other"), 103).size).toBe(0);
  const result = achievements({ [q.id]: q.answer }, readHistory(store, guest, 103), 103);
  expect(result.correct).toBe(1);
  expect(result.fixed).toBe(1);
  expect([...result.days]).toEqual([101]);
  expect(parseEvidence("bad", 103)).toBeNull();
  expect(parseEvidence('{"day":104,"missedFirst":true}', 103)).toBeNull();
  expect(parseEvidence('{"day":null,"missedFirst":false}', 103)).toBeNull();
});

test("existing progress counts without fabricated streaks or graded DSA credit", () => {
  const q = quizzes[0];
  const result = achievements({ [q.id]: q.answer, "pair-budget": true, "peak-window": true, "first-slot": true }, new Map(), 100);
  expect(result.correct).toBe(1);
  expect(result.current).toBe(0);
  expect(result.fixed).toBe(0);
  expect(result.badges.find(b => b.kind === "Self-reported")?.value).toBe(3);
  const full = achievements({}, new Map(quizzes.slice(0, 7).map((item, i) =>
    [item.id, { missedFirst: false, day: 100 + i }])), 106);
  expect(full.current).toBe(7);
  expect(full.badges.filter(b => b.kind === "Consistency" && b.value >= b.goal)).toHaveLength(2);
});

test("mobile learner can correct an answer, see badges and filter the collection", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const q = quizzes[0];
  await page.goto("/practice/" + q.id);
  await page.getByRole("radio").nth((q.answer + 1) % q.options.length).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("radio").nth(q.answer).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText(/Badge earned.*Second look/)).toBeVisible();
  await page.getByRole("link", { name: "View badges" }).click();
  await expect(page.getByText("2 / 10", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Earned", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Second look" })).toBeVisible();
  await page.getByRole("button", { name: "In progress" }).click();
  await expect(page.getByRole("article")).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.reload();
  await expect(page.getByRole("img", { name: "New quiz solved", exact: true })).toHaveCount(1);
});

test("blocked badge storage does not interfere with normal practice saves", async ({ page }) => {
  await page.addInitScript(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith("openflow.achievements.")) throw new Error("quota");
      save.call(this, k, v);
    };
  });
  const q = quizzes[0];
  await page.goto("/practice/" + q.id);
  await page.getByRole("radio").nth(q.answer).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText(/Badge history could not be saved/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Correct", exact: true })).toBeVisible();
  await page.goto("/dashboard");
  await page.getByRole("link", { name: /View achievements/ }).click();
  await expect(page.getByRole("img", { name: "No new quiz solved", exact: true })).toHaveCount(7);
  await expect(page.getByRole("img", { name: "New quiz solved", exact: true })).toHaveCount(0);
});

test("a failed practice write earns no badge or activity day", async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("openflow.practice.")) throw new Error("quota");
      write.call(this, key, value);
    };
  });
  const q = quizzes[0];
  await page.goto("/practice/" + q.id);
  await page.getByRole("radio").nth(q.answer).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText(/Progress is available for this page only/)).toBeVisible();
  await expect(page.getByText(/Badge earned/)).toHaveCount(0);
  await page.goto("/achievements");
  await expect(page.getByRole("img", { name: "No new quiz solved", exact: true })).toHaveCount(7);
  await expect(page.getByText("0 / 10", { exact: true }).first()).toBeVisible();
});
