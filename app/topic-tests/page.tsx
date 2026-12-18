"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "@/lib/account";
import { byId, levels, topicOf } from "./pool";
import { change, grade, groupsFor, restore, start, type Difficulty, type Session } from "./engine";
import styles from "./test.module.css";

function Builder({ begin }: { begin: (s: Session) => void }) {
  const [level, setLevel] = useState<Difficulty>("Mixed");
  const [selected, setSelected] = useState<string[]>([]);
  const [amount, setAmount] = useState("5");
  const [minutes, setMinutes] = useState("10");
  const groups = groupsFor(level);
  const keys = [...groups.keys()];
  const maximum = (selected.length ? selected : keys).reduce((n, t) => n + groups.get(t)!.length, 0);
  const minimum = Math.max(1, selected.length);
  const count = Number(amount);
  function configure(next: string[], difficulty: Difficulty) {
    const available = groupsFor(difficulty);
    const limit = (next.length ? next : [...available.keys()]).reduce((n, t) => n + available.get(t)!.length, 0);
    setLevel(difficulty);
    setSelected(next);
    setAmount(String(Math.min(limit, Math.max(1, next.length, Math.trunc(count)))));
  }
  const valid = count >= minimum && count <= maximum && !!amount && Number.isInteger(count) && Number.isInteger(+minutes) && +minutes >= 1 && +minutes <= 120;
  return <form onSubmit={event => {
    event.preventDefault();
    const result = start(level, selected, count, Number(minutes), Date.now());
    if (result) begin(result);
  }}>
    <h1>Build a timed test</h1>
    <p>Mix aptitude, CS fundamentals and DSA concepts. Coding questions here test reasoning without running code.</p>
    <div className={styles.controls}>
      <label>Difficulty<select value={level} onChange={e => {
        configure([], e.target.value as Difficulty);
      }}>{["Mixed", ...levels].map(l => <option key={l}>{l}</option>)}</select></label>
      <label>Questions<input type="number" required min={minimum} max={maximum}
        value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <label>Minutes<input type="number" required min={1} max={120} value={minutes}
        onChange={e => setMinutes(e.target.value)} /></label>
    </div>
    <p>Difficulty is an estimate. Mixed includes unrated quizzes. Changing difficulty resets topic choices.</p>
    <fieldset>
      <legend>Choose topics</legend>
      <p>Leave all unchecked for a random mix. Each selected topic gets at least one question. Choose {minimum}–{maximum} questions.</p>
      <div className={styles.row}>
        <strong aria-live="polite">{maximum} available · {selected.length || "All"} topics</strong>
        <button type="button" className="secondary" disabled={!selected.length} onClick={() => configure([], level)}>Clear topics</button>
      </div>
      {[...new Set([...groups.values()].map(list => list[0].track))].map(track => <div key={track}>
        <h2>{track}</h2>
        <div className={styles.grid}>{keys.filter(k => groups.get(k)![0].track === track).map(k => {
          const items = groups.get(k)!;
          return <label key={k}><input type="checkbox" aria-label={k} checked={selected.includes(k)}
            onChange={e => configure(e.target.checked ? [...selected, k] : selected.filter(t => t !== k), level)} />
            <span>{items[0].topic} ({items.length})</span></label>;
        })}</div>
      </div>)}
    </fieldset>
    <p>One point per correct answer. No negative marking. The timer continues during refreshes. This tab stores your test separately from practice progress.</p>
    <div className={styles.bar}>
      <strong>{amount ? count : "–"} questions · {minutes || "–"} min</strong>
      <button disabled={!valid}>Start timed test</button>
    </div>
  </form>;
}

function Report({ session, reset }: { session: Session; reset: () => void }) {
  const { rows, topics, correct, skipped } = grade(session);
  return <>
    <small>{session.status === "expired" ? "Time expired" : "Submitted"}</small>
    <h1>Test results</h1>
    <div className={styles.panel}>
      <strong className={styles.score}>{correct} / {rows.length}</strong>
      <p>{correct} correct · {rows.length - correct - skipped} incorrect · {skipped} skipped</p>
      {topics.map(t => <div className={styles.row} key={t.name}>
        <span>{t.name}</span><strong>{t.correct} / {t.total}</strong>
      </div>)}
    </div>
    <h2>Review answers</h2>
    {rows.map(({ q, choice, correct: right }, i) => <details key={q.id}>
      <summary>{i + 1}. {q.topic} · {right ? "Correct" : choice === null ? "Skipped" : "Incorrect"}</summary>
      <p>{q.prompt}</p>
      <p>Your answer · {choice === null ? "Skipped" : q.options[choice]}</p>
      <strong>Correct answer · {q.options[q.answer]}</strong>
      <p>{q.explanation}</p>
      {!q.id.startsWith("concept:") && <Link prefetch={false} href={"/practice/" + q.id}>Practise this question</Link>}
    </details>)}
    <p>Building another test clears this report.</p>
    <button onClick={reset}>Build another test</button>
  </>;
}

function Test({ storageKey }: { storageKey: string }) {
  const [session, setSession] = useState<Session | null | undefined>();
  const [time, setTime] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [warning, setWarning] = useState("");
  const focus = useRef<HTMLDivElement>(null);
  const unavailable = "Tab storage unavailable. Refreshing may lose your test.";

  useEffect(() => {
    const now = Date.now();
    setTime(now);
    try {
      const raw = sessionStorage.getItem(storageKey);
      const saved = raw === null ? null : restore(raw, now);
      if (raw !== null && !saved) setWarning("Your previous test could not be restored. Please start a new one.");
      setSession(saved);
    } catch { setSession(null); setWarning(unavailable); }
  }, [storageKey]);

  useEffect(() => {
    if (!session) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(session));
      setWarning("");
    } catch { setWarning(unavailable); }
  }, [session, storageKey]);

  const end = session?.end;
  const status = session?.status;
  useEffect(() => {
    if (!end || status !== "active") return;
    const tick = () => {
      const now = Date.now();
      setTime(now);
      if (now >= end) setSession(s => s && change(s, { type: "tick" }, now));
    };
    const interval = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [end, status]);

  useEffect(() => {
    if (status) {
      focus.current?.focus();
      focus.current?.scrollIntoView({ block: "start" });
    }
  }, [session?.index, status, confirm]);

  function act(action: Parameters<typeof change>[1]) {
    const now = Date.now();
    setSession(s => s && change(s, action, now));
  }

  if (session === undefined) return <p>Loading test…</p>;
  if (!session) return <>{warning && <p role="alert">{warning}</p>}<Builder begin={s => {
    setTime(Date.now()); setSession(s); setConfirm(false);
  }} /></>;
  const { ids, index, answers } = session;
  const q = byId.get(ids[index])!;
  const seconds = Math.max(0, Math.ceil((session.end - time) / 1000));
  const skipped = answers.filter(a => a === null).length;
  return <div ref={focus} tabIndex={-1}>
    {warning && <p role="alert">{warning}</p>}
    {status !== "active" ? <Report session={session} reset={() => {
      try { sessionStorage.removeItem(storageKey); } catch { setWarning(unavailable); }
      setSession(null);
      window.scrollTo(0, 0);
    }} /> : <>
      <div className={styles.row}><strong>{ids.length - skipped} of {ids.length} answered</strong>
        <strong role="timer" aria-label="Time remaining">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong>
      </div>
      <progress aria-label="Questions answered" max={ids.length} value={ids.length - skipped} />
      {confirm ? <>
        <h1>Submit test?</h1>
        <p>{skipped} unanswered. Submission locks your answers.</p>
        <div className={styles.row}>
          <button onClick={() => act({ type: "finish" })}>Confirm submission</button>
          <button className="secondary" onClick={() => setConfirm(false)}>Keep working</button>
        </div>
      </> : <>
        <small>{topicOf(q)} · {q.level ?? "Unrated"}</small>
        <h1 className={styles.title}>Question {index + 1} of {ids.length}</h1>
        <fieldset key={q.id} className={styles.choices}>
          <legend>{q.prompt}</legend>
          {q.options.map((option, i) => <label key={i}>
            <input type="radio" name="choice" checked={answers[index] === i} onChange={() => act({ type: "pick", choice: i })} />
            {option}
          </label>)}
        </fieldset>
        <div className={styles.row}>
          <button className="secondary" disabled={!index} onClick={() => act({ type: "go", index: index - 1 })}>Previous</button>
          <button className="secondary" disabled={answers[index] === null} onClick={() => act({ type: "pick", choice: null })}>Clear choice</button>
          {index < ids.length - 1 && <button onClick={() => act({ type: "go", index: index + 1 })}>Next</button>}
        </div>
        <h2>Jump to question</h2>
        <div className={styles.map}>{answers.map((answer, i) => <button key={ids[i]}
          aria-current={index === i ? "step" : undefined}
          aria-label={"Question " + (i + 1) + (answer === null ? ", unanswered" : ", answered")}
          className={answer === null ? "secondary" : undefined} onClick={() => act({ type: "go", index: i })}>
          {i + 1}{answer !== null && "✓"}
        </button>)}</div>
        <button onClick={() => setConfirm(true)}>Review and submit</button>
      </>}
    </>}
  </div>;
}

export default function TopicTests() {
  const { user, loading } = useAccount();
  const key = "openflow.topic-test.v1:" + (user?.id ?? "guest");
  return <main className={"wrap narrow " + styles.root}>
    {loading ? "Loading account…" : <Test key={key} storageKey={key} />}
  </main>;
}
