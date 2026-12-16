import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { catalog, isDrill } from "../../lib/catalog";

type ExportedExercise = {
  id: string;
  track: string;
  title: string;
  status: string;
};

type ProgressReport = {
  version: number;
  exportedAt: string;
  exercises: ExportedExercise[];
};

async function guestProgress(page: Page) {
  return page.evaluate(() =>
    Object.keys(localStorage)
      .filter(
        key =>
          key === "openflow.practice.v1" ||
          key.startsWith("openflow.practice.v2.answer:")
      )
      .sort()
      .map(key => [key, localStorage.getItem(key)])
  );
}

async function downloadReport(page: Page): Promise<ProgressReport> {
  const downloadPromise = page.waitForEvent("download");

  await page
    .getByRole("button", { name: "Download progress (JSON)" })
    .click();

  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe("openflow-progress.json");

  const path = await download.path();
  expect(path).not.toBeNull();

  return JSON.parse(await readFile(path!, "utf8"));
}

test("exports accurate guest progress without changing saved answers", async ({
  page,
}) => {
  const drill = catalog.find(isDrill);
  const quizzes = catalog.filter(q => !isDrill(q));

  expect(drill).toBeDefined();
  expect(quizzes.length).toBeGreaterThanOrEqual(2);

  if (!drill) throw new Error("No drill found");

  const [correctQuiz, missedQuiz] = quizzes;
  if (isDrill(correctQuiz) || isDrill(missedQuiz)) {
    throw new Error("Expected quiz exercises");
  }

  const wrongAnswer =
    (missedQuiz.answer + 1) % missedQuiz.options.length;

  const selectedIds = new Set([
    drill.id,
    correctQuiz.id,
    missedQuiz.id,
  ]);

  const untouched = catalog.find(q => !selectedIds.has(q.id));
  expect(untouched).toBeDefined();

  await page.goto(`/practice/${drill.id}`);

  expect(await guestProgress(page)).toEqual([]);

  await page.getByRole("button", { name: "Mark self-solved" }).click();
  await expect(
    page.getByRole("button", { name: "Undo self-solved" })
  ).toBeVisible();

  await page.goto(`/practice/${correctQuiz.id}`);

  await page.locator('input[name="answer"]').nth(correctQuiz.answer).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(
    page.getByRole("heading", { name: "Correct", exact: true })
  ).toBeVisible();

  await page.goto(`/practice/${missedQuiz.id}`);

  await page.locator('input[name="answer"]').nth(wrongAnswer).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(
    page.getByRole("heading", { name: "Review this question" })
  ).toBeVisible();

  await page.goto("/study");

  await expect(
    page.getByRole("button", { name: "Download progress (JSON)" })
  ).toBeVisible();

  const expectedStatuses = new Map([
    [drill.id, "self-solved"],
    [correctQuiz.id, "correct"],
    [missedQuiz.id, "review"],
  ]);

  function validateReport(report: ProgressReport) {
    expect(report.version).toBe(1);
    expect(typeof report.exportedAt).toBe("string");
    expect(Number.isFinite(Date.parse(report.exportedAt))).toBe(true);
    expect(new Date(report.exportedAt).toISOString()).toBe(
      report.exportedAt
    );

    expect(Array.isArray(report.exercises)).toBe(true);

    const actualIds = report.exercises.map(q => q.id);
    const expectedIds = catalog.map(q => q.id);

    expect(new Set(actualIds).size).toBe(actualIds.length);
    expect([...actualIds].sort()).toEqual([...expectedIds].sort());

    const exportedById = new Map(
      report.exercises.map(q => [q.id, q])
    );

    for (const question of catalog) {
      const exported = exportedById.get(question.id);

      expect(exported).toBeDefined();
      expect(exported?.track).toBe(question.track);
      expect(exported?.title).toBe(question.title);
      expect(exported?.status).toBe(
        expectedStatuses.get(question.id) ?? "unattempted"
      );
    }

    expect(exportedById.get(untouched!.id)?.status).toBe(
      "unattempted"
    );

    const statuses = new Set(report.exercises.map(q => q.status));

    expect(statuses).toEqual(
      new Set(["self-solved", "correct", "review", "unattempted"])
    );
  }

  const beforeExport = await guestProgress(page);

  const firstStart = Date.now();
  const firstReport = await downloadReport(page);
  const firstEnd = Date.now();

  validateReport(firstReport);

  expect(Date.parse(firstReport.exportedAt)).toBeGreaterThanOrEqual(
    firstStart
  );
  expect(Date.parse(firstReport.exportedAt)).toBeLessThanOrEqual(
    firstEnd
  );

  expect(await guestProgress(page)).toEqual(beforeExport);

  await page.reload();

  await expect(
    page.getByRole("button", { name: "Download progress (JSON)" })
  ).toBeVisible();

  expect(await guestProgress(page)).toEqual(beforeExport);

  const secondStart = Date.now();
  const secondReport = await downloadReport(page);
  const secondEnd = Date.now();

  expect(Date.parse(secondReport.exportedAt)).toBeGreaterThanOrEqual(
    secondStart
  );
  expect(Date.parse(secondReport.exportedAt)).toBeLessThanOrEqual(
    secondEnd
  );

  validateReport(secondReport);

  expect(secondReport.exercises).toEqual(firstReport.exercises);
  expect(await guestProgress(page)).toEqual(beforeExport);
});
