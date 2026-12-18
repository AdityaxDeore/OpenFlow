import { catalog, type Question } from "@/lib/catalog";
import { localDateString, parseReviewQueue, REVIEW_QUEUE_STORAGE_KEY, saveReviewQueue } from "@/lib/review-queue";

export const categories = [
  "Concept gap", "Calculation", "Wrong approach", "Time management",
  "Careless mistake", "Forgotten formula", "Other",
] as const;

export type Entry = {
  category: typeof categories[number];
  note: string;
  resolved: boolean;
};

export function notebookPrefix(userId?: string) {
  return "openflow.mistakes.v1:" + (userId ?? "guest") + ":";
}

export function parseEntry(raw: string | null): Entry | null {
  if (raw === null) return null;
  try {
    const item = JSON.parse(raw);
    if (item && categories.includes(item.category) && typeof item.note === "string" &&
        item.note.length <= 1000 && typeof item.resolved === "boolean") {
      return { category: item.category, note: item.note, resolved: item.resolved };
    }
  } catch { /* Ignore a damaged entry without hiding the others. */ }
  return null;
}

const known = new Set(catalog.map(q => q.id));

// Re-read before adding. Never replace a damaged or newer queue format with an empty one.
export function queueExercise(q: Question) {
  try {
    const raw = localStorage.getItem(REVIEW_QUEUE_STORAGE_KEY);
    const entries = parseReviewQueue(raw, known);
    const existing = entries.find(e => e.id === q.id);
    if (existing) return "Already scheduled for " + existing.dueDate + ".";
    if (raw !== null) {
      const data = JSON.parse(raw);
      const list = Array.isArray(data) ? data : data?.version === 1 ? data.entries : null;
      if (!Array.isArray(list) || list.length !== entries.length) {
        return "Review queue needs attention. No changes made.";
      }
    }
    const warning = saveReviewQueue([...entries, { id: q.id, dueDate: localDateString(), streak: 0 }]);
    return warning || "Added for review today.";
  } catch {
    return "Could not read the review queue. No changes made.";
  }
}
