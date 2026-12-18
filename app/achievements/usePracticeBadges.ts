"use client";

import { useEffect, useRef, useState } from "react";
import { useAccount } from "@/lib/account";
import { quizzes } from "@/lib/catalog";
import { accountDay, fetchHistory } from "./account-history";
import { achievements, dayNumber, prefix, readHistory, recordQuiz, type Answers, type History } from "./rules";

function newAwards(previous: Answers, answers: Answers, before: History, after: History, today: number) {
  const earned = new Set(achievements(previous, before, today).badges.filter(b => b.value >= b.goal).map(b => b.title));
  const unlocked = achievements(answers, after, today).badges.filter(b => b.value >= b.goal && !earned.has(b.title));
  return unlocked.length ? "Badge earned · " + unlocked.map(b => b.title).join(", ") : "";
}

export function usePracticeBadges(id: string, answers: Answers, ready: boolean, warning: string) {
  const { user } = useAccount();
  const learner = user?.id;
  const key = prefix(learner);
  const pending = useRef<{ id: string; key: string; choice: number; before: Answers } | null>(null);
  const baseline = useRef<Promise<History | null> | null>(null);
  const generation = useRef(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    baseline.current = learner && quizzes.some(q => q.id === id)
      ? fetchHistory(learner).catch(() => null) : null;
    return () => { generation.current++; };
  }, [learner, id]);

  function submitted(choice: number) {
    generation.current++;
    setNotice("");
    pending.current = { id, key, choice, before: answers };
  }

  useEffect(() => {
    const request = pending.current;
    if (!request || !ready) return;
    pending.current = null;
    if (warning || request.key !== key || request.id !== id || request.choice !== answers[id]) return;
    if (learner) {
      // The practice write and evidence trigger have already committed together.
      // Only read here. Never manufacture account awards from guest storage.
      const token = generation.current;
      const before = baseline.current;
      const after = fetchHistory(learner).catch(() => null);
      baseline.current = after;
      void Promise.all([before, after]).then(([old, current]) => {
        if (generation.current !== token) return;
        if (!old || !current) setNotice("Could not check account badges. Your answer was saved.");
        else setNotice(newAwards(request.before, answers, old, current, accountDay()));
      });
      return;
    }
    try {
      const today = dayNumber();
      const before = readHistory(localStorage, key, today);
      recordQuiz(localStorage, key, id, request.choice, today);
      setNotice(newAwards(request.before, answers, before, readHistory(localStorage, key, today), today));
    } catch {
      setNotice("Badge history could not be saved in this browser.");
    }
  }, [answers, id, key, learner, ready, warning]);

  return { submitted, notice };
}
