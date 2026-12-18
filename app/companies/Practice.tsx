"use client";

import Link from "next/link";
import { useCallback } from "react";
import { Countdown, useTabAttempt } from "@/components/TimedAttempt";
import { useAccount } from "@/lib/account";
import { getExerciseById, isDrill } from "@/lib/catalog";
import { useProgress } from "@/lib/progress";
import type { Guide } from "./guides";
import styles from "./companies.module.css";

const duration = 6 * 60_000;
type Round = { end: number; picks: (number | null)[]; submitted: boolean; expired?: boolean };

function closeIfExpired(round: Round, now: number): Round {
  if (round.submitted || round.expired || now < round.end) return round;
  return { ...round, expired: true };
}

function restore(raw: string, guide: Guide, now: number): Round | null {
  try {
    const s = JSON.parse(raw);
    if (!s || !Number.isSafeInteger(s.end) || s.end <= 0 || s.end > now + duration ||
      typeof s.submitted !== "boolean" || (s.expired !== undefined && typeof s.expired !== "boolean") ||
      (s.submitted && s.expired) || !Array.isArray(s.picks) ||
      s.picks.length !== guide.questions.length ||
      !s.picks.every((v: unknown) => v === null ||
        (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 4))) return null;
    return closeIfExpired(s, now);
  } catch { return null; }
}

export default function Practice({ guide }: { guide: Guide }) {
  const { loading, user } = useAccount();
  const { answers, ready, warning, retryLoad } = useProgress();
  const key = "openflow.company.v1:" + (user?.id ?? "guest") + ":" + guide.slug;
  const exercises = guide.exercises.flatMap(id => {
    const q = getExerciseById(id);
    if (!q) return [];
    const saved = answers[id];
    const done = isDrill(q) ? saved === true : saved === q.answer;
    return [{ q, done, state: saved === undefined ? "Start" : !done ? "Review" : isDrill(q) ? "Self-solved" : "Correct" }];
  });
  return <>
    <h2>01 · {guide.focus}</h2>
    {warning && <p role="alert">{warning} {!ready && <button onClick={retryLoad}>Retry</button>}</p>}
    {ready && <p>{exercises.filter(e => e.done).length} of {exercises.length} complete · Coding exercises are self-graded.</p>}
    <ol className={styles.list}>{exercises.map(({ q, state }) => <li key={q.id}>
      <Link prefetch={false} href={"/practice/" + q.id}>{q.title}</Link>
      <small>{q.topic}{ready && " · " + state}</small>
    </li>)}</ol>
    <h2>02 · Six-minute practice round</h2>
    <p>Four questions. One point per correct answer. No penalty for skips. The clock keeps running through refreshes. This tab keeps the latest round separately from your practice scores.</p>
    {!loading && <TimedRound key={key} storageKey={key} guide={guide} />}
  </>;
}

function TimedRound({ storageKey, guide }: { storageKey: string; guide: Guide }) {
  const readRound = useCallback((raw: string, now: number) => restore(raw, guide, now), [guide]);
  const { attempt: round, setAttempt: setRound, warning: notice } = useTabAttempt(
    storageKey, readRound, "Invalid saved round. Start again.",
    "Tab storage unavailable. Keep this page open to retain answers.",
  );
  const expire = useCallback((now: number) => {
    setRound(s => s && closeIfExpired(s, now));
  }, [setRound]);
  const finished = round?.submitted || round?.expired;

  function begin() {
    const time = Date.now();
    setRound({ end: time + duration, picks: guide.questions.map(() => null), submitted: false });
  }
  function update(index?: number, choice?: number) {
    const time = Date.now();
    setRound(prev => {
      if (!prev || prev.submitted || prev.expired) return prev;
      if (time >= prev.end) return closeIfExpired(prev, time);
      if (index === undefined) return { ...prev, submitted: true };
      return { ...prev, picks: prev.picks.map((v, i) => i === index ? choice ?? null : v) };
    });
  }
  const skipped = round?.picks.filter(p => p === null).length ?? 0;
  const score = guide.questions.filter((item, i) => item[2] === round?.picks[i]).length;

  return <section className={styles.panel} aria-label="Practice round">
    {notice && <p role="alert">{notice}</p>}
    {round === undefined ? <p>Loading round…</p> : !round ? <button onClick={begin}>Start practice round</button> : <>
      {finished ? <p role="status"><strong>{round.submitted ? "Submitted" : "Time expired"} · {score} / {guide.questions.length} correct · {skipped} skipped</strong></p> :
        <div className={styles.timer}><Countdown end={round.end} onExpire={expire} /> · {skipped} unanswered</div>}
      {guide.questions.map(([prompt, options, answer, explanation], i) => {
        const pick = round.picks[i];
        return finished ? <article key={prompt}>
          <h3>{i + 1}. {prompt}</h3>
          <small>{pick === null ? "Skipped" : pick === answer ? "Correct" : "Incorrect · " + options[pick]}</small>
          <strong>Answer · {options[answer]}</strong>
          <p>{explanation}</p>
        </article> : <fieldset key={prompt}>
          <legend>{i + 1}. {prompt}</legend>
          {options.map((label, j) => <label key={label}>
            <input type="radio" name={"item-" + i} checked={pick === j} onChange={() => update(i, j)} />{label}
          </label>)}
          {pick !== null && <button className="secondary" onClick={() => update(i)}>Clear choice</button>}
        </fieldset>;
      })}
      {finished ? <>
        <p><Link href="/study">Return to study tools</Link></p>
        <p>A retake replaces this result and repeats the questions.</p>
        <button onClick={begin}>Retake round</button>
      </> : <button onClick={() => update()}>Submit round</button>}
    </>}
  </section>;
}
