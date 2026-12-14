const legacyKey = "openflow.practice.v1";
const answerPrefix = "openflow.practice.v2.answer:";

function parseSaved(raw: string | null): unknown {
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** Read existing progress without copying or rewriting its shared snapshot. */
export function readGuestAnswers(storage: Pick<Storage, "getItem">, exerciseIds: readonly string[]) {
  const legacy = parseSaved(storage.getItem(legacyKey));
  const previous = legacy && typeof legacy === "object" ? legacy as Record<string, unknown> : {};
  const answers: Record<string, unknown> = {};
  for (const id of exerciseIds) {
    const saved = parseSaved(storage.getItem(answerPrefix + id));
    // A recorded null masks an older answer. No entry falls back to v1.
    const value = saved === undefined ? previous[id] : saved;
    if (value !== null && value !== undefined) answers[id] = value;
  }
  return answers;
}

/** A single atomic localStorage write cannot clobber another exercise's answer. */
export function writeGuestAnswer(storage: Pick<Storage, "setItem">, id: string, value?: number | true) {
  storage.setItem(answerPrefix + id, JSON.stringify(value ?? null));
}

export function isGuestProgressKey(key: string | null) {
  return key === null || key === legacyKey || key.startsWith(answerPrefix);
}
