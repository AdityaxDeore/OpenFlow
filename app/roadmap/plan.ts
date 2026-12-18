import { sections } from "../readiness/questions";
import type { report } from "../readiness/engine";

export type Result = ReturnType<typeof report>;
export const durations = [7, 15, 30] as const;
export type Duration = typeof durations[number];
export type Focus = { name: string; wrong: number; skipped: number };
export type Plan = { days: Duration; focus: Focus[]; done: number[]; created: number };

const topics = sections.flatMap(s => s.topics);
const exercises: Record<string, string[]> = {
  "Search and arrays": ["first-slot", "prefix-sum-range-queries", "sorted-squares"],
  "Graph traversal": ["team-hops", "course-prerequisite-cycle"],
  "Percentages": ["successive-percentage-change", "restored-price", "pass-rate"],
  "Ratios and averages": ["team-ratio", "combine-group-means", "average-score"],
  "Rates and work": ["joint-work", "train-passes-platform", "return-trip"],
  "Deduction": ["inference", "meridian-passage-inference", "meridian-passage-assumption"],
  "Ordering": ["seat-order"],
  "Databases": ["sql-join", "sql-null", "db-atomicity"],
  "Operating systems": ["vm", "deadlock", "trace-lru-eviction"],
  "Networking": ["tcp-stream", "http-etag-revalidation", "http-401-vs-403"],
  "Object-oriented programming": ["oop-dispatch"],
};

export function createPlan(result: Result, days: Duration, created: number): Plan {
  const focus = result.groups.flatMap(group => group.topics)
    .map(({ name, wrong, skipped }) => ({ name, wrong, skipped }))
    .sort((a, b) => b.wrong - a.wrong || b.skipped - a.skipped);
  return { days, focus, done: [], created };
}

// Persist aggregate evidence only. Never restore links or instructions from storage.
export function readPlan(raw: string | null): Plan | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (!p || !durations.includes(p.days) || !Number.isSafeInteger(p.created) || p.created <= 0 ||
      !Array.isArray(p.done) || new Set(p.done).size !== p.done.length ||
      !p.done.every((n: number) => Number.isInteger(n) && n >= 1 && n <= p.days) ||
      !Array.isArray(p.focus) || p.focus.length !== topics.length ||
      !p.focus.every((f: Focus) => {
        const topic = topics.find(t => t.name === f?.name);
        return topic && Number.isInteger(f.wrong) && f.wrong >= 0 &&
          Number.isInteger(f.skipped) && f.skipped >= 0 && f.wrong + f.skipped <= topic.items.length;
      }) || new Set(p.focus.map((f: Focus) => f.name)).size !== topics.length) return null;
    return p;
  } catch { return null; }
}

export type Session = {
  day: number; title: string; reason: string; task: string; href: string; action: string; minutes: number;
};

export function schedule(plan: Plan): Session[] {
  const visits = new Map<string, number>();
  const sessions: Session[] = [];
  const gaps = plan.focus.filter(f => f.wrong + f.skipped > 0);
  const targets = gaps.length ? gaps : plan.focus;
  let next = 0;
  let review = 0;
  for (let day = 1; day <= plan.days; day++) {
    if (day === plan.days) {
      sessions.push({ day, title: "Check your progress", reason: "Final review", minutes: 35,
        task: "Retake the assessment. Explain two solutions without notes. The questions repeat, so check your reasoning as well as your score.",
        href: "/readiness#assessment", action: "Go to assessment" });
      continue;
    }
    if (day % 7 === 0 && day < plan.days - 1) {
      sessions.push({ day, title: "Timed checkpoint", reason: "Aptitude and CS fundamentals", minutes: 15,
        task: "Take the eight-minute mock. Use the remaining time to write a correction for each missed question.",
        href: "/mock", action: "Open mock" });
      continue;
    }
    // After three practice days, every third day revisits an earlier priority after intervening work.
    // Rotate across the full curriculum on other days, including full-score attempts.
    const revisit = (next + review) % 3 === 0 && next >= 3;
    let f = revisit ? targets[review++ % Math.min(3, targets.length)] : plan.focus[next++ % plan.focus.length];
    if (sessions[sessions.length - 1]?.title === f.name) f = plan.focus[next++ % plan.focus.length];
    const topic = topics.find(t => t.name === f.name)!;
    const count = visits.get(f.name) ?? 0;
    visits.set(f.name, count + 1);
    const ids = exercises[f.name] ?? [];
    const id = ids.length ? ids[count % ids.length] : undefined;
    const reason = f.wrong ? f.wrong + " incorrect · " + f.skipped + " skipped"
      : f.skipped ? f.skipped + " skipped · Check understanding" : "All correct · Extend your skills";
    const task = count === 0 ? topic.task + " Solve the linked exercise and justify your answer."
      : count === 1 ? "Recall the method without notes. Solve the exercise, then explain one common mistake."
      : "Change one input or assumption in the exercise. Predict the result and verify it by hand.";
    sessions.push({ day, title: f.name, reason, task, minutes: 25,
      href: id ? "/practice/" + id : "/dashboard", action: count ? "Review exercise" : "Practise" });
  }
  return sessions;
}
