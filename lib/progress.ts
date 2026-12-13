"use client";

import { useEffect, useState } from "react";
import { auth, useAccount } from "./account";
import { catalog, isDrill } from "./catalog";
import { isGuestProgressKey, readGuestAnswers, writeGuestAnswer } from "./guest-progress";

const exerciseIds = catalog.map(question => question.id);
type Answers = Record<string, number | true>;

function validAnswers(saved: unknown): Answers {
  const answers: Answers = {};
  if (!saved || typeof saved !== "object") return answers;
  for (const q of catalog) {
    const value = (saved as Record<string, unknown>)[q.id];
    if (
      isDrill(q)
        ? value === true
        : typeof value === "number" &&
          Number.isInteger(value) &&
          value >= 0 &&
          value < q.options.length
    ) {
      answers[q.id] = value as number | true;
    }
  }
  return answers;
}

export function useProgress() {
  const { user, loading } = useAccount();
  const learner = user?.id;
  const [retry, setRetry] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    if (loading) return;
    if (learner && auth) {
      let active = true;
      setReady(false);
      setWarning("");
      auth.from("practice_answers").select("exercise_id,answer").eq("learner_id", learner)
        .then(({ data, error }) => {
          if (!active) return;
          if (error) { setWarning("Could not load your saved progress."); return; }
          setAnswers(validAnswers(Object.fromEntries(data.map(row => [row.exercise_id, row.answer]))));
          setReady(true);
        });
      return () => { active = false; };
    }
    function sync() {
      try {
        setAnswers(validAnswers(readGuestAnswers(localStorage, exerciseIds)));
        setWarning("");
      } catch {
        setWarning("Saved progress is unavailable in this browser.");
      }
      setReady(true);
    }
    sync();
    const onStorage = (e: StorageEvent) => {
      if (isGuestProgressKey(e.key)) sync();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [learner, loading, retry]);
  async function record(id: string, value?: number | true) {
    if (!ready) return;
    if (learner && auth) {
      setReady(false);
      const table = auth.from("practice_answers");
      const { error } = value === undefined
        ? await table.delete().eq("learner_id", learner).eq("exercise_id", id)
        : await table.upsert({ learner_id: learner, exercise_id: id, answer: value });
      if (error) setWarning("Could not save this answer. Please try again.");
      else {
        setWarning("");
        setAnswers(previous => {
          const next = { ...previous };
          if (value === undefined) delete next[id];
          else next[id] = value;
          return next;
        });
      }
      setReady(true);
      return;
    }
    try {
      writeGuestAnswer(localStorage, id, value);
      setAnswers(validAnswers(readGuestAnswers(localStorage, exerciseIds)));
      setWarning("");
    } catch {
      setAnswers(previous => {
        const next = { ...previous };
        if (value === undefined) delete next[id];
        else next[id] = value;
        return next;
      });
      setWarning(
        "Progress is available for this page only. Browser storage is unavailable.",
      );
    }
  }
  return { answers, ready, record, warning, retryLoad: () => setRetry(n => n + 1) };
}
