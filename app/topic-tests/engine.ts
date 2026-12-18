import { byId, pool, topicOf, type Item, type Level } from "./pool";

export type Difficulty = Level | "Mixed";
export type Session = {
  ids: string[]; answers: (number | null)[]; index: number;
  end: number; minutes: number; status: "active" | "submitted" | "expired";
};

export function groupsFor(level: Difficulty) {
  const groups = new Map<string, Item[]>();
  for (const q of pool) {
    if (level !== "Mixed" && q.level !== level) continue;
    const key = topicOf(q);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(q);
  }
  return groups;
}

function shuffle<T>(items: T[]) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function start(level: Difficulty, topics: string[], count: number, minutes: number, now: number): Session | null {
  const groups = groupsFor(level);
  const selected = [...new Set(topics)];
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120 ||
      !Number.isInteger(count) || count < Math.max(1, selected.length) ||
      selected.some(t => !groups.has(t))) return null;
  // Draw without replacement. Each selected topic contributes before any gets a second turn.
  const buckets = shuffle(selected.length ? selected : [...groups.keys()]).map(t => shuffle(groups.get(t)!));
  if (count > buckets.reduce((n, items) => n + items.length, 0)) return null;
  const ids: string[] = [];
  while (ids.length < count) {
    for (const items of buckets) {
      const q = items.pop();
      if (q) ids.push(q.id);
      if (ids.length === count) break;
    }
  }
  return { ids, minutes, end: now + minutes * 60_000, index: 0, answers: ids.map(() => null), status: "active" };
}

type Action = { type: "pick"; choice: number | null } | { type: "go"; index: number }
  | { type: "finish" } | { type: "tick" };

function validPick(id: string, choice: unknown): boolean {
  const q = byId.get(id);
  return !!q && (choice === null || (typeof choice === "number" && Number.isInteger(choice) &&
    choice >= 0 && choice < q.options.length));
}

export function change(s: Session, action: Action, now: number): Session {
  if (s.status !== "active") return s;
  if (now >= s.end) return { ...s, status: "expired" };
  switch (action.type) {
    case "tick": return s;
    case "finish": return { ...s, status: "submitted" };
    case "go": return s.ids[action.index] ? { ...s, index: action.index } : s;
    case "pick":
      if (!validPick(s.ids[s.index], action.choice)) return s;
      return { ...s, answers: s.answers.map((v, i) => i === s.index ? action.choice : v) };
  }
}

export function restore(raw: string, now: number): Session | null {
  try {
    const s = JSON.parse(raw);
    if (!s || !Number.isInteger(s.minutes) || s.minutes < 1 || s.minutes > 120 ||
        !Number.isSafeInteger(s.end) || s.end <= 0 || s.end > now + s.minutes * 60_000 ||
        !["active", "submitted", "expired"].includes(s.status) ||
        !Array.isArray(s.ids) || !s.ids.length || s.ids.length > pool.length ||
        new Set(s.ids).size !== s.ids.length || !Number.isInteger(s.index) || !s.ids[s.index] ||
        !Array.isArray(s.answers) || s.answers.length !== s.ids.length ||
        !s.ids.every((id: string, i: number) => validPick(id, s.answers[i]))) return null;
    return change(s, { type: "tick" }, now);
  } catch { return null; }
}

export function grade(s: Session) {
  const rows = s.ids.map((id, i) => {
    const q = byId.get(id)!;
    return { q, choice: s.answers[i], correct: s.answers[i] === q.answer };
  });
  const topics = [...new Set(rows.map(r => topicOf(r.q)))].map(name => {
    const items = rows.filter(r => topicOf(r.q) === name);
    return { name, total: items.length, correct: items.filter(r => r.correct).length };
  });
  return { rows, topics, correct: rows.filter(r => r.correct).length, skipped: rows.filter(r => r.choice === null).length };
}
