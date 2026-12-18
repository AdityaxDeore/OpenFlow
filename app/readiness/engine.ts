import { sections } from "./questions";

export const questions = sections.flatMap(section => section.topics.flatMap(topic =>
  topic.items.map(([prompt, options, answer, explanation]) =>
    ({ section, topic, prompt, options, answer, explanation }))));
export const minutes = sections.reduce((sum, section) => sum + section.minutes, 0);
const duration = minutes * 60_000;

export type Attempt = {
  end: number;
  index: number;
  answers: (number | null)[];
  status: "active" | "submitted" | "expired";
};

export function start(now: number): Attempt {
  return { end: now + duration, index: 0, answers: questions.map(() => null), status: "active" };
}

export type Action = { type: "pick"; value: number | null } | { type: "go"; index: number }
  | { type: "finish" } | { type: "tick" };

export function transition(state: Attempt, action: Action, now: number): Attempt {
  if (state.status !== "active") return state;
  if (now >= state.end) return { ...state, status: "expired" };
  switch (action.type) {
    case "finish": return { ...state, status: "submitted" };
    case "go": return questions[action.index] ? { ...state, index: action.index } : state;
    case "pick":
      if (!validChoice(action.value, state.index)) return state;
      return { ...state, answers: state.answers.map((old, i) => i === state.index ? action.value : old) };
    case "tick": return state;
  }
}

function validChoice(value: unknown, index: number) {
  return value === null || (typeof value === "number" && Number.isInteger(value) &&
    value >= 0 && value < questions[index].options.length);
}

export function restore(raw: string, now: number): Attempt | null {
  try {
    const s = JSON.parse(raw);
    if (!s || !Number.isSafeInteger(s.end) || s.end <= 0 || s.end > now + duration ||
      !Number.isInteger(s.index) || !questions[s.index] ||
      !["active", "submitted", "expired"].includes(s.status) ||
      !Array.isArray(s.answers) || s.answers.length !== questions.length ||
      !s.answers.every(validChoice)) return null;
    return transition(s, { type: "tick" }, now);
  } catch { return null; }
}

export function report(answers: Attempt["answers"]) {
  const rows = questions.map((q, i) => ({ ...q, choice: answers[i], correct: answers[i] === q.answer }));
  function count(items: typeof rows) {
    const correct = items.filter(row => row.correct).length;
    const skipped = items.filter(row => row.choice === null).length;
    return { total: items.length, correct, skipped, wrong: items.length - skipped - correct };
  }
  const groups = sections.map(section => ({
    ...section, ...count(rows.filter(row => row.section === section)),
    topics: section.topics.map(topic => ({
      ...topic, track: section.track, ...count(rows.filter(row => row.topic === topic)),
    })),
  }));
  const priorities = groups.flatMap(group => group.topics)
    .filter(t => t.wrong + t.skipped > 0)
    .sort((a, b) => b.wrong - a.wrong || b.skipped - a.skipped).slice(0, 3);
  return { ...count(rows), rows, groups, priorities };
}
