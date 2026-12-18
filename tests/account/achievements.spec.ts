import { expect, test } from "@playwright/test";
import { quizzes } from "../../lib/catalog";

test("signed-in badges restore on a clean browser and stay separate from guests", async ({ browser }) => {
  const rows = quizzes.slice(0, 3).map((q, i) => {
    const first = (q.answer + 1) % q.options.length;
    const day = Math.floor(Date.now() / 86_400_000) - i;
    return { exercise_id: q.id, first_choice: first, choice_days: { [first]: day - 1, [q.answer]: day } };
  });
  for (let device = 0; device < 2; device++) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.route("**/fixture-evidence", route => route.fulfill({ json: rows }));
    await page.goto("/achievements?signed-in");
    await expect(page.getByRole("img", { name: "New quiz solved", exact: true })).toHaveCount(3);
    await page.getByRole("button", { name: "Earned", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Course correction" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Three in a row" })).toBeVisible();
    await page.goto("/achievements");
    await expect(page.getByRole("img", { name: "No new quiz solved", exact: true })).toHaveCount(7);
    await context.close();
  }
});

test("failed account reads offer a retry and never import local badges", async ({ page }) => {
  let failed = true;
  await page.route("**/fixture-evidence", route => failed
    ? route.fulfill({ status: 503 }) : route.fulfill({ json: [] }));
  await page.addInitScript(id => {
    for (const scope of ["guest", "learner-1"]) {
      localStorage.setItem("openflow.achievements.v1:" + scope + ":" + id,
        JSON.stringify({ missedFirst: true, day: Math.floor(Date.now() / 86_400_000) }));
    }
  }, quizzes[0].id);
  await page.goto("/achievements?signed-in");
  await expect(page.getByText(/Account badge history is unavailable/)).toBeVisible();
  failed = false;
  await page.getByRole("button", { name: "Reload badges" }).click();
  await expect(page.getByText(/Account badge history is unavailable/)).toHaveCount(0);
  await expect(page.getByRole("img", { name: "New quiz solved", exact: true })).toHaveCount(0);
});
