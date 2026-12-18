import { expect, test } from "@playwright/test";
import { byId, levels, pool, topicOf } from "../../app/topic-tests/pool";
import { change, grade, groupsFor, restore, start } from "../../app/topic-tests/engine";

test("topic sampling is bounded, distinct and respects difficulty", () => {
  expect(byId.size).toBe(pool.length);
  for (const level of [...levels, "Mixed"] as const) {
    const groups = groupsFor(level);
    const topics = [...groups.keys()];
    const size = [...groups.values()].flat().length;
    const session = start(level, topics, size, 10, 1)!;
    expect(new Set(session.ids).size).toBe(size);
    const items = session.ids.map(id => byId.get(id)!);
    expect(new Set(items.slice(0, topics.length).map(topicOf)).size).toBe(topics.length);
    if (level !== "Mixed") expect(items.every(q => q.level === level)).toBe(true);
    expect(start(level, topics, topics.length - 1, 10, 1)).toBeNull();
    expect(start(level, [], size + 1, 10, 1)).toBeNull();
    expect(grade({ ...session, answers: items.map(q => q.answer) }).correct).toBe(size);
  }
  expect(start("Mixed", ["unknown"], 1, 10, 0)).toBeNull();
  expect(start("Mixed", [], 1, 0, 0)).toBeNull();
  expect(start("Mixed", [], 1, 121, 0)).toBeNull();
});

test("late answers and corrupt sessions cannot change grading", () => {
  const s = start("Easy", [], 2, 1, 100)!;
  expect(restore(JSON.stringify(s), 200)).toEqual(s);
  const size = byId.get(s.ids[0])!.options.length;
  for (const choice of [-1, size, 0.5, NaN, Infinity]) {
    expect(change(s, { type: "pick", choice }, 200)).toBe(s);
  }
  const picked = change(s, { type: "pick", choice: size - 1 }, 200);
  expect(picked.answers[0]).toBe(size - 1);
  expect(change(picked, { type: "pick", choice: null }, 201).answers[0]).toBeNull();
  const late = change(s, { type: "pick", choice: 0 }, s.end);
  expect(late.status).toBe("expired");
  expect(grade(late).skipped).toBe(2);
  expect(restore(JSON.stringify(s), s.end)).toEqual(late);
  expect(restore(JSON.stringify({ ...s, answers: [99, null] }), 101)).toBeNull();
  expect(restore(JSON.stringify({ ...s, ids: [s.ids[0], s.ids[0]] }), 101)).toBeNull();
  expect(restore("invalid", 101)).toBeNull();
});

test("mobile builder, cross-topic minimum, refresh and answer review", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/tracks");
  await page.getByRole("link", { name: /Build a timed test/ }).click();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByLabel("Difficulty").selectOption("Easy");
  await page.getByRole("checkbox", { name: "DSA · Arrays and search" }).check();
  await expect(page.getByLabel("Questions", { exact: true })).toHaveValue("1");
  await page.getByRole("checkbox", { name: "DSA · Trees and graphs" }).check();
  await expect(page.getByLabel("Questions", { exact: true })).toHaveValue("2");
  await page.getByLabel("Minutes").fill("3");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await button("Start timed test").click();
  await page.getByRole("radio").first().check();
  await button("Next").click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Question 2 of 2" })).toBeVisible();
  await button("Previous").click();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await button("Review and submit").click();
  await button("Keep working").click();
  await button("Review and submit").click();
  await button("Confirm submission").click();
  await expect(page.getByText("0 correct · 1 incorrect · 1 skipped")).toBeVisible();
  await expect(page.locator("main details")).toHaveCount(2);
  await page.reload();
  await button("Build another test").click();
  await expect(button("Start timed test")).toBeEnabled();
});

test("deadline applies during confirmation and does not touch the mock", async ({ page }) => {
  await page.clock.install();
  await page.goto("/topic-tests");
  await page.evaluate(() => sessionStorage.setItem("openflow.mock.v1", "untouched"));
  await page.getByLabel("Minutes").fill("1");
  await page.getByRole("button", { name: "Start timed test" }).click();
  await page.getByRole("button", { name: "Review and submit" }).click();
  await page.clock.fastForward(61_000);
  await expect(page.getByText("Time expired")).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("openflow.mock.v1"))).toBe("untouched");
});

test("a blocked tab can still run a test in memory", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", { get() { throw new Error("blocked"); } });
  });
  await page.goto("/topic-tests");
  await page.getByRole("button", { name: "Start timed test" }).click();
  await expect(page.getByText(/Tab storage unavailable/)).toBeVisible();
  await page.getByRole("radio").first().check();
  await expect(page.getByText("1 of 5 answered")).toBeVisible();
});
