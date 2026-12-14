import dsa from "../generated/dsa.json";
import aptitude from "../generated/aptitude.json";
import fundamentals from "../generated/cs.json";

export type Drill = (typeof dsa)[number];
export type Quiz = (typeof aptitude)[number];
export type Question = Drill | Quiz;
export const tracks = ["DSA", "Aptitude", "CS fundamentals"] as const;
export const catalog: Question[] = [...dsa, ...aptitude, ...fundamentals];
export const quizzes = [...aptitude, ...fundamentals];
export function isDrill(q: Question): q is Drill {
  return "code" in q;
}

/**
 * Lookup index by exercise ID. Built once per module evaluation from the same
 * bank, so `catalog` keeps its order and stays the single source of truth for
 * ordering. Duplicate IDs are not expected (the content tests reject them) and
 * the first entry wins, which matches the previous `catalog.find` behaviour.
 */
const byId = new Map<string, { question: Question; position: number }>();
catalog.forEach((question, position) => {
  if (!byId.has(question.id)) byId.set(question.id, { question, position });
});

/** Resolve one exercise by ID. Returns undefined for an unknown ID. */
export function getExerciseById(id: string): Question | undefined {
  return byId.get(id)?.question;
}

/**
 * Next exercise in the same track, or undefined at the end of the track.
 * Scans forward from the current position, so the result follows catalog order
 * and a track that is split across the bank still links correctly.
 */
export function getNextExerciseId(id: string): string | undefined {
  const entry = byId.get(id);
  if (!entry) return undefined;
  for (let position = entry.position + 1; position < catalog.length; position += 1) {
    if (catalog[position].track === entry.question.track) return catalog[position].id;
  }
  return undefined;
}
