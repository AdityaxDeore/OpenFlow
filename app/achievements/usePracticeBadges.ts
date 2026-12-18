"use client";

import { useEffect, useRef, useState } from "react";
import { useAccount } from "@/lib/account";
import { achievements, dayNumber, prefix, readHistory, recordQuiz, type Answers } from "./rules";

// Observe confirmed practice submissions only. Loading an old answer, a failed save,
// or an update from another tab without a local submission cannot earn a day.
export function usePracticeBadges(id: string, answers: Answers, ready: boolean, warning: string) {
  const { user } = useAccount();
  const key = prefix(user?.id);
  const pending = useRef<{ id: string; key: string; choice: number; before: Answers } | null>(null);
  const [notice, setNotice] = useState("");

  function submitted(choice: number) {
    setNotice("");
    pending.current = { id, key, choice, before: answers };
  }

  useEffect(() => {
    const request = pending.current;
    if (!request || !ready) return;
    pending.current = null;
    if (warning || request.key !== key || request.id !== id || request.choice !== answers[id]) return;
    try {
      const today = dayNumber();
      const before = achievements(request.before, readHistory(localStorage, key, today), today);
      recordQuiz(localStorage, key, id, request.choice, today);
      const after = achievements(answers, readHistory(localStorage, key, today), today);
      const earned = new Set(before.badges.filter(b => b.value >= b.goal).map(b => b.title));
      const unlocked = after.badges.filter(b => b.value >= b.goal && !earned.has(b.title));
      if (unlocked.length) setNotice("Badge earned · " + unlocked.map(b => b.title).join(", "));
    } catch {
      setNotice("Badge history could not be saved in this browser.");
    }
  }, [answers, id, key, ready, warning]);

  return { submitted, notice };
}
