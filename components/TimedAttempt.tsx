"use client";

import { useEffect, useState } from "react";

// The parent keys each attempt by account and assessment. Keep restore stable.
export function useTabAttempt<T>(
  key: string,
  restore: (raw: string, now: number) => T | null,
  invalid: string,
  unavailable: string,
) {
  const [attempt, setAttempt] = useState<T | null | undefined>();
  const [warning, setWarning] = useState("");

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key);
      const saved = raw === null ? null : restore(raw, Date.now());
      if (raw !== null && saved === null) setWarning(invalid);
      setAttempt(saved);
    } catch {
      setWarning(unavailable);
      setAttempt(null);
    }
  }, [key, restore, invalid, unavailable]);

  useEffect(() => {
    if (attempt == null) return;
    // Retry only the latest unsaved snapshot, without resetting the deadline.
    function save() {
      try {
        sessionStorage.setItem(key, JSON.stringify(attempt));
        setWarning("");
        stop();
      } catch {
        setWarning(unavailable);
        window.addEventListener("focus", save);
        window.addEventListener("pagehide", save);
        document.addEventListener("visibilitychange", save);
      }
    }
    function stop() {
      window.removeEventListener("focus", save);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    }
    save();
    return stop;
  }, [attempt, key, unavailable]);

  function reset() {
    try {
      sessionStorage.removeItem(key);
      setWarning("");
    } catch { setWarning(unavailable); }
    setAttempt(null);
  }
  return { attempt, setAttempt, warning, reset };
}

// Only this component re-renders as seconds pass. Actions still check the
// absolute deadline themselves in case the browser throttles background tabs.
export function Countdown({ end, onExpire }: { end: number; onExpire: (now: number) => void }) {
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil((end - Date.now()) / 1000)));
  useEffect(() => {
    function tick() {
      const now = Date.now();
      setSeconds(Math.max(0, Math.ceil((end - now) / 1000)));
      if (now >= end) onExpire(now);
    }
    tick();
    const interval = window.setInterval(tick, 500);
    window.addEventListener("pageshow", tick);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("pageshow", tick);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [end, onExpire]);

  return <strong role="timer" aria-label="Time remaining">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong>;
}
