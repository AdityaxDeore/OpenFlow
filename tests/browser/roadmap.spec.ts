import { expect, test } from "@playwright/test";
import { questions, report, start } from "../../app/readiness/engine";
import { createPlan, durations, readPlan, schedule } from "../../app/roadmap/plan";
import { getExerciseById } from "../../lib/catalog";

test("rank mistakes before skips, revisit them and end on the selected day", () => {
  const answers: (number | null)[] = questions.map(q => q.answer);
  answers[0] = null;
  answers[3] = 0;
  answers[4] = 0;
  for (const days of durations) {
    const plan = createPlan(report(answers), days, 100);
    const rows = schedule(plan);
    expect(rows).toHaveLength(days);
    expect(rows[0].title).toBe("Graph traversal");
    expect(rows[1].title).toBe("Search and arrays");
    expect(rows[3].title).toBe(rows[0].title);
    expect(rows[days - 1].href).toBe("/readiness#assessment");
    expect(rows.filter(s => s.href === "/mock")).toHaveLength(days === 7 ? 0 : days === 15 ? 1 : 4);
    expect(readPlan(JSON.stringify(plan))).toEqual(plan);
    expect(readPlan(JSON.stringify({ ...plan, done: [days + 1] }))).toBeNull();
    expect(readPlan(JSON.stringify({ ...plan, focus: Array(plan.focus.length).fill(plan.focus[0]) }))).toBeNull();
    expect(readPlan("bad")).toBeNull();
  }
});

test("full marks still produce varied practice with valid catalog links", () => {
  const plan = createPlan(report(questions.map(q => q.answer)), 30, 1);
  const rows = schedule(plan);
  expect(new Set(rows.map(s => s.title)).size).toBe(plan.focus.length + 2);
  for (const [i, row] of rows.entries()) {
    expect(row.title).not.toBe(rows[i - 1]?.title);
    if (row.href.startsWith("/practice/")) expect(getExerciseById(row.href.slice(10))).toBeDefined();
  }
});

test("save from the report, reopen in another tab and confirm replacements", async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/readiness");
  await page.getByRole("button", { name: "Start assessment" }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Review and submit" }).click();
  await page.getByRole("button", { name: "Confirm submission" }).click();
  await page.getByRole("button", { name: "30 days", exact: true }).click();
  await page.getByRole("button", { name: "Create roadmap" }).click();
  await page.getByRole("checkbox", { name: "Complete day 1", exact: true }).check();
  await expect(page.getByText("1 of 30 days complete")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const other = await context.newPage();
  await other.goto("/roadmap");
  await expect(other.getByText("1 of 30 days complete")).toBeVisible();
  await other.getByRole("button", { name: "Week 5" }).click();
  await expect(other.getByText("Check your progress", { exact: true })).toBeVisible();
  await other.close();
  await page.getByRole("button", { name: "Build from this result" }).click();
  await page.getByRole("button", { name: "15 days", exact: true }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("1 of 30 days complete")).toBeVisible();
  await page.getByRole("button", { name: "Build from this result" }).click();
  await page.getByRole("button", { name: "15 days", exact: true }).click();
  await page.getByRole("button", { name: "Confirm replacement" }).click();
  await expect(page.getByText("0 of 15 days complete")).toBeVisible();
});

test("no personalization from an empty attempt", async ({ page }) => {
  await page.goto("/readiness");
  await page.evaluate(value => sessionStorage.setItem("openflow.readiness.v1:guest", value),
    JSON.stringify({ ...start(Date.now()), status: "submitted" }));
  await page.reload();
  await expect(page.getByText(/No questions attempted/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Create roadmap" })).toHaveCount(0);
});
