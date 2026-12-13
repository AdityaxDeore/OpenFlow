import { catalog, isDrill, tracks, type Question } from "./catalog";

export type PracticeAnswers = Readonly<Record<string, number | true>>;
export function practiceState(q: Question, answers: PracticeAnswers) {
  const value = answers[q.id];
  if (isDrill(q)) return value === true ? "solved" : "new";
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= q.options.length) return "new";
  return value === q.answer ? "solved" : "review";
}
export function skillProfile(answers: PracticeAnswers) {
  return tracks.flatMap(track => {
    const topics = new Map<string, Question[]>();
    for (const q of catalog.filter(q => q.track === track)) {
      const items = topics.get(q.topic) ?? [];
      items.push(q);
      topics.set(q.topic, items);
    }
    return Array.from(topics, ([topic, items]) => {
      const solved = items.filter(q => practiceState(q, answers) === "solved").length;
      const attempted = items.filter(q => practiceState(q, answers) !== "new").length;
      const quizzes = items.filter(q => !isDrill(q) && practiceState(q, answers) !== "new");
      const correct = quizzes.filter(q => practiceState(q, answers) === "solved").length;
      return { track, topic, total: items.length, solved, attempted, coverage: Math.round(solved / items.length * 100), quizAccuracy: quizzes.length ? Math.round(correct / quizzes.length * 100) : null, quizAttempts: quizzes.length };
    });
  });
}
export function dailyMission(answers: PracticeAnswers, limit: number) {
  const cap = Math.max(0, Math.min(10, Math.floor(Number.isFinite(limit) ? limit : 0)));
  const ranked = catalog.filter(q => practiceState(q, answers) !== "solved");
  const result: Question[] = [];
  for (const state of ["review", "new"] as const) {
    const queues = tracks.map(track => ranked.filter(q => q.track === track && practiceState(q, answers) === state));
    while (result.length < cap && queues.some(q => q.length)) {
      for (const queue of queues) {
        if (result.length === cap) break;
        const item = queue.shift();
        if (item) result.push(item);
      }
    }
  }
  return result.map(question => ({ question, reason: practiceState(question, answers) === "review" ? "Revisit missed quiz" : "Explore unattempted exercise" }));
}
