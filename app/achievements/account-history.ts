import { quizzes } from "@/lib/catalog";
import { auth } from "@/lib/account";
import type { History } from "./rules";

export function accountDay() {
  return Math.floor(Date.now() / 86_400_000);
}

type Row = {
  exercise_id: string;
  first_choice: number;
  choice_days: Record<string, number>;
};

// Resolve against the current catalog instead of trusting a client-supplied score.
export function accountHistory(rows: Row[]): History {
  const byId = new Map(rows.map(r => [r.exercise_id, r]));
  const history: History = new Map();
  for (const q of quizzes) {
    const row = byId.get(q.id);
    if (!row || !Number.isInteger(row.first_choice) || row.first_choice < 0 ||
        row.first_choice >= q.options.length || !row.choice_days ||
        !Number.isInteger(row.choice_days[row.first_choice])) continue;
    const day = row.choice_days[q.answer];
    history.set(q.id, {
      missedFirst: row.first_choice !== q.answer,
      day: Number.isInteger(day) && day > 0 ? day : null,
    });
  }
  return history;
}

export async function fetchHistory(learner: string): Promise<History> {
  if (!auth) throw new Error("Account unavailable");
  const rows: Row[] = [];
  // Limit requests to known quiz IDs. Neither arbitrary IDs nor self-solved drills count.
  for (let i = 0; i < quizzes.length; i += 40) {
    const ids = quizzes.slice(i, i + 40).map(q => q.id);
    const { data, error } = await auth.from("achievement_evidence")
      .select("exercise_id,first_choice,choice_days")
      .eq("learner_id", learner).in("exercise_id", ids);
    if (error || !data) throw new Error("Achievement history unavailable");
    rows.push(...data);
  }
  return accountHistory(rows);
}
