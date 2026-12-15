export const REVIEW_QUEUE_STORAGE_KEY = "openflow.study.review-queue.v1";
export const REVIEW_INTERVALS = [1, 3, 7, 14] as const;

export type ReviewRating = "again" | "remembered";

export interface ReviewEntry {
  id: string;
  dueDate: string; // Local calendar date YYYY-MM-DD
  streak: number;
}

export function localDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const next = new Date(y, m - 1, d + days);
  return localDateString(next);
}

export function scheduleReview(
  entry: ReviewEntry,
  rating: ReviewRating,
  today: string = localDateString(),
): ReviewEntry {
  if (rating === "again") {
    return {
      id: entry.id,
      streak: 0,
      dueDate: addDays(today, 1),
    };
  }
  const interval = REVIEW_INTERVALS[Math.min(entry.streak, REVIEW_INTERVALS.length - 1)];
  return {
    id: entry.id,
    streak: entry.streak + 1,
    dueDate: addDays(today, interval),
  };
}

function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export function parseReviewQueue(raw: string | null, knownIds: Set<string>): ReviewEntry[] {
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object") return [];
  const list = Array.isArray(parsed)
    ? parsed
    : (parsed as { version?: unknown; entries?: unknown }).version === 1 &&
        Array.isArray((parsed as { entries?: unknown }).entries)
      ? (parsed as { entries: unknown[] }).entries
      : [];
  const seen = new Set<string>();
  const valid: ReviewEntry[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    if (
      typeof candidate.id === "string" &&
      knownIds.has(candidate.id) &&
      !seen.has(candidate.id) &&
      isValidDateString(candidate.dueDate) &&
      typeof candidate.streak === "number" &&
      Number.isInteger(candidate.streak) &&
      candidate.streak >= 0
    ) {
      seen.add(candidate.id);
      valid.push({
        id: candidate.id,
        dueDate: candidate.dueDate,
        streak: candidate.streak,
      });
    }
  }
  return valid;
}

export function loadReviewQueue(knownIds: Set<string>): {
  entries: ReviewEntry[];
  warning: string;
} {
  try {
    const raw = window.localStorage.getItem(REVIEW_QUEUE_STORAGE_KEY);
    return { entries: parseReviewQueue(raw, knownIds), warning: "" };
  } catch {
    return {
      entries: [],
      warning: "Review queue could not be loaded from this browser.",
    };
  }
}

export function saveReviewQueue(entries: ReviewEntry[]): string {
  try {
    window.localStorage.setItem(
      REVIEW_QUEUE_STORAGE_KEY,
      JSON.stringify({ version: 1, entries }),
    );
    return "";
  } catch {
    return "Could not save review queue. Check browser storage.";
  }
}

export function mutateReviewQueue(
  knownIds: Set<string>,
  fallbackEntries: ReviewEntry[],
  mutator: (current: ReviewEntry[]) => ReviewEntry[],
): { entries: ReviewEntry[]; warning: string } {
  const loaded = loadReviewQueue(knownIds);
  const base = loaded.warning ? fallbackEntries : loaded.entries;
  const next = mutator(base);
  const saveWarning = saveReviewQueue(next);
  return { entries: next, warning: saveWarning || loaded.warning };
}
