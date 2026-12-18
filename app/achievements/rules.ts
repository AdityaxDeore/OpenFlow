import { catalog, isDrill, quizzes } from "@/lib/catalog";

export type Answers = Record<string, number | true>;
type Evidence = { missedFirst: boolean; day: number | null };
export type History = Map<string, Evidence>;

export function prefix(userId?: string) {
  return "openflow.achievements.v1:" + (userId ?? "guest") + ":";
}

// Local calendar ordinals remain adjacent even across daylight-saving changes.
export function dayNumber(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

export function parseEvidence(raw: string | null, today: number): Evidence | null {
  if (raw === null) return null;
  try {
    const e = JSON.parse(raw);
    if (typeof e?.missedFirst !== "boolean") return null;
    if (e.day === null && e.missedFirst) return { missedFirst: true, day: null };
    if (Number.isInteger(e.day) && e.day > 0 && e.day <= today) {
      return { missedFirst: e.missedFirst, day: e.day };
    }
  } catch { /* One malformed entry must not hide other badges. */ }
  return null;
}

export function readHistory(storage: Pick<Storage, "getItem">, key: string, today: number) {
  const entries: History = new Map();
  for (const q of quizzes) {
    const e = parseEvidence(storage.getItem(key + q.id), today);
    if (e) entries.set(q.id, e);
  }
  return entries;
}

// Called only after a learner submits an answer and the practice screen confirms it.
// A later retry cannot turn an already correct quiz into a new correction or activity day.
export function recordQuiz(storage: Pick<Storage, "getItem" | "setItem">, key: string,
  id: string, choice: number, today: number) {
  const q = quizzes.find(item => item.id === id);
  if (!q || !Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return;
  const previous = parseEvidence(storage.getItem(key + id), today);
  if (previous && (previous.day !== null || choice !== q.answer)) return;
  const next: Evidence = {
    missedFirst: previous?.missedFirst ?? choice !== q.answer,
    day: choice === q.answer ? today : null,
  };
  storage.setItem(key + id, JSON.stringify(next));
}

export function streaks(days: number[], today: number) {
  let best = 0, run = 0, previous = -Infinity;
  for (const day of [...new Set(days)].sort((a, b) => a - b)) {
    run = day === previous + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { best, current: previous >= today - 1 ? run : 0 };
}

export type Badge = {
  title: string; requirement: string; value: number; goal: number;
  kind: "Practice" | "Consistency" | "Improvement" | "Self-reported";
  href: string;
};

export function achievements(answers: Answers, history: History, today: number) {
  const topics = new Set<string>();
  const days: number[] = [];
  let correct = 0, aptitude = 0, cs = 0, fixed = 0, coding = 0;
  for (const q of catalog) {
    if (isDrill(q)) {
      if (answers[q.id] === true) coding++;
      continue;
    }
    const e = history.get(q.id);
    if (e && e.day !== null) {
      days.push(e.day);
      if (e.missedFirst) fixed++;
    } else if (answers[q.id] !== q.answer) continue;
    correct++;
    topics.add(q.track + "/" + q.topic);
    if (q.track === "Aptitude") aptitude++;
    if (q.track === "CS fundamentals") cs++;
  }
  const { current, best } = streaks(days, today);
  const badges: Badge[] = [
    { title: "First hit", requirement: "Answer one practice quiz correctly.", value: correct, goal: 1, kind: "Practice", href: "/dashboard" },
    { title: "Double digits", requirement: "Get 10 different quizzes right.", value: correct, goal: 10, kind: "Practice", href: "/dashboard" },
    { title: "Topic explorer", requirement: "Get a correct answer in five quiz topics.", value: topics.size, goal: 5, kind: "Practice", href: "/tracks" },
    { title: "Aptitude five", requirement: "Solve five different aptitude quizzes.", value: aptitude, goal: 5, kind: "Practice", href: "/tracks/aptitude" },
    { title: "CS five", requirement: "Solve five different CS quizzes.", value: cs, goal: 5, kind: "Practice", href: "/tracks/cs-fundamentals" },
    { title: "Three in a row", requirement: "Solve a new quiz on three consecutive days.", value: best, goal: 3, kind: "Consistency", href: "/dashboard" },
    { title: "Full week", requirement: "Solve a new quiz on seven consecutive days.", value: best, goal: 7, kind: "Consistency", href: "/dashboard" },
    { title: "Second look", requirement: "Correct a quiz you first got wrong.", value: fixed, goal: 1, kind: "Improvement", href: "/mistakes" },
    { title: "Course correction", requirement: "Correct three different quizzes after an initial miss.", value: fixed, goal: 3, kind: "Improvement", href: "/mistakes" },
    { title: "Coding practice", requirement: "Keep three DSA drills marked self-solved.", value: coding, goal: 3, kind: "Self-reported", href: "/tracks/dsa" },
  ];
  return { badges, correct, fixed, current, best, days: new Set(days) };
}
