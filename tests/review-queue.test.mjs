import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  parseReviewQueue,
  rateReviewEntry,
  removeReviewEntry,
  scheduleReview,
} from "../lib/review-queue.ts";

test("scheduleReview advances Remembered through 1, 3, 7, 14 days and caps at 14", () => {
  const today = "2026-12-15";
  let entry = { id: "pair-budget", dueDate: today, streak: 0 };

  entry = scheduleReview(entry, "remembered", today);
  assert.deepEqual(entry, { id: "pair-budget", dueDate: "2026-12-16", streak: 1 });

  entry = scheduleReview(entry, "remembered", "2026-12-16");
  assert.deepEqual(entry, { id: "pair-budget", dueDate: "2026-12-19", streak: 2 });

  entry = scheduleReview(entry, "remembered", "2026-12-19");
  assert.deepEqual(entry, { id: "pair-budget", dueDate: "2026-12-26", streak: 3 });

  entry = scheduleReview(entry, "remembered", "2026-12-26");
  assert.deepEqual(entry, { id: "pair-budget", dueDate: "2027-01-09", streak: 4 });

  // Capped at 14 days
  entry = scheduleReview(entry, "remembered", "2027-01-09");
  assert.deepEqual(entry, { id: "pair-budget", dueDate: "2027-01-23", streak: 5 });
});

test("scheduleReview resets streak and schedules tomorrow on Again", () => {
  const entry = { id: "pair-budget", dueDate: "2026-12-15", streak: 3 };
  const next = scheduleReview(entry, "again", "2026-12-15");
  assert.deepEqual(next, { id: "pair-budget", dueDate: "2026-12-16", streak: 0 });
});

test("addDays handles month and year rollover", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
});

test("parseReviewQueue filters unknown IDs and malformed entries", () => {
  const known = new Set(["pair-budget"]);
  const raw = JSON.stringify({
    version: 1,
    entries: [
      { id: "pair-budget", dueDate: "2026-12-15", streak: 2 },
      { id: "unknown-id", dueDate: "2026-12-15", streak: 0 },
      { id: "pair-budget", dueDate: "bad-date", streak: 0 },
      { id: "pair-budget", dueDate: "2026-99-99", streak: 0 },
      { id: "pair-budget", dueDate: "2026-02-30", streak: 0 },
    ],
  });
  assert.deepEqual(parseReviewQueue(raw, known), [
    { id: "pair-budget", dueDate: "2026-12-15", streak: 2 },
  ]);
});

test("rateReviewEntry rejects stale entries that were already scheduled in another tab", () => {
  const staleExpected = { id: "pair-budget", dueDate: "2026-12-15", streak: 0 };
  const current = [{ id: "pair-budget", dueDate: "2026-12-16", streak: 1 }];
  const res = rateReviewEntry(current, staleExpected, "remembered", "2026-12-15");
  assert.equal(res.stale, true);
  assert.deepEqual(res.entries, current);
});

test("removeReviewEntry rejects stale entries when replaced in another tab", () => {
  const staleExpected = { id: "pair-budget", dueDate: "2026-12-15", streak: 2 };
  const current = [{ id: "pair-budget", dueDate: "2026-12-15", streak: 0 }];
  const res = removeReviewEntry(current, staleExpected);
  assert.equal(res.stale, true);
  assert.deepEqual(res.entries, current);
});
