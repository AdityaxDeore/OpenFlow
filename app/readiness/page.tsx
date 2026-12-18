"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "@/lib/account";
import { sections } from "./questions";
import { minutes, questions, report, restore, start, transition, type Action, type Attempt } from "./engine";
import Roadmap from "../roadmap/Roadmap";
import styles from "./readiness.module.css";

function Results({ attempt, restart }: { attempt: Attempt; restart: () => void }) {
  const result = report(attempt.answers);
  return <>
    <small>{attempt.status === "expired" ? "Time expired" : "Submitted"} · Placement readiness</small>
    <h1>Your assessment report</h1>
    <div className={styles.panel}>
      <strong className={styles.score}>{result.correct} / {result.total}</strong>
      <p>{result.correct} correct · {result.wrong} incorrect · {result.skipped} skipped</p>
      <p>One point per correct answer. This small sample measures performance on these questions only. It cannot predict placement or coding ability.</p>
    </div>
    <h2>Your next session</h2>
    {result.priorities.length ? <>
      <p>Topics with the most incorrect answers come first. Skips break ties.</p>
      <ol>{result.priorities.map(t => <li key={t.name}>
        <strong>{t.name}</strong> · {t.wrong ? t.wrong + " incorrect" : "Unfinished"} — {t.task}{" "}
        <Link href={"/tracks/" + t.track}>Browse the {t.track === "dsa" ? "DSA" : t.track === "aptitude" ? "aptitude" : "CS fundamentals"} track</Link>
      </li>)}</ol>
    </> : <p>Full marks. Try a <Link href="/tracks/dsa">coding exercise</Link> to test implementation skills.</p>}
    <Roadmap result={result} />
    <h2>Section breakdown</h2>
    <div className={styles.grid}>{result.groups.map(group => <section className={styles.panel} key={group.name}>
      <h3>{group.name}</h3>
      <strong>{group.correct} / {group.total} correct</strong>
      <progress aria-label={group.name} value={group.correct} max={group.total} />
      {group.topics.map(t => <small key={t.name}>{t.name} · {t.correct}/{t.total} correct · {t.skipped} skipped
        {t.total - t.skipped < 2 && " · Too few attempts"}</small>)}
    </section>)}</div>
    <h2>Review answers</h2>
    {result.rows.map((row, i) => <details key={row.prompt}>
      <summary>{i + 1}. {row.topic.name} · {row.correct ? "Correct" : row.choice === null ? "Skipped" : "Incorrect"}</summary>
      <strong>{row.prompt}</strong>
      <p>Your answer · {row.choice === null ? "Skipped" : row.options[row.choice]}<br />
        Correct answer · {row.options[row.answer]}</p>
      <p>{row.explanation}</p>
    </details>)}
    <p>Starting again replaces this report and repeats the same questions.</p>
    <button id="assessment" onClick={restart}>Retake assessment</button>
  </>;
}

export default function Readiness() {
  const { user, loading } = useAccount();
  const storageKey = "openflow.readiness.v1:" + (user?.id ?? "guest");
  return loading ? <main className="wrap narrow">Loading account…</main> :
    <Diagnostic key={storageKey} storageKey={storageKey} />;
}

function Diagnostic({ storageKey }: { storageKey: string }) {
  const [attempt, setAttempt] = useState<Attempt | null | undefined>(undefined);
  const [warning, setWarning] = useState("");
  const [now, setNow] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const focus = useRef<HTMLDivElement>(null);
  const failure = "Storage unavailable. Keep this page open. Refreshing may lose your answers.";

  useEffect(() => {
    const time = Date.now();
    setNow(time);
    try {
      const raw = sessionStorage.getItem(storageKey);
      const saved = raw === null ? null : restore(raw, time);
      if (raw !== null && !saved) setWarning("The previous session could not be restored. Start a new assessment.");
      setAttempt(saved);
    } catch {
      setWarning(failure);
      setAttempt(null);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!attempt) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(attempt));
      setWarning("");
    } catch { setWarning(failure); }
  }, [attempt, storageKey]);

  useEffect(() => {
    if (attempt?.status !== "active") return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= attempt.end) setAttempt(s => s && transition(s, { type: "tick" }, time));
    };
    const interval = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [attempt?.status, attempt?.end]);

  useEffect(() => {
    if (attempt) {
      focus.current?.focus();
      focus.current?.scrollIntoView({ block: "start" });
    }
  }, [attempt?.index, attempt?.status, confirming]);

  function begin() {
    const time = Date.now();
    setNow(time);
    setConfirming(false);
    setAttempt(start(time));
  }
  function act(action: Action) {
    const time = Date.now();
    setAttempt(s => s && transition(s, action, time));
    setConfirming(false);
  }

  if (attempt === undefined) return <main className="wrap narrow">Loading assessment…</main>;
  const answered = attempt?.answers.filter(a => a !== null).length ?? 0;
  const remaining = Math.max(0, Math.ceil(((attempt?.end ?? 0) - now) / 1000));
  const index = attempt?.index ?? 0;
  const q = questions[index];

  return <main className={"wrap narrow " + styles.root}>
    {warning && <p role="alert">{warning}</p>}
    <div ref={focus} tabIndex={-1}>
      {!attempt ? <>
        <small>DIAGNOSTIC · {questions.length} QUESTIONS · {minutes} MINUTES</small>
        <h1>Placement readiness</h1>
        <p>Check your fundamentals and get up to three focused practice tasks. No sign-in required.</p>
        <div className={styles.grid}>{sections.map(section => <section key={section.name} className={styles.panel}>
          <small>{section.topics.reduce((n, t) => n + t.items.length, 0)} questions · {section.minutes} min suggested</small>
          <h2>{section.name}</h2>
          <p>{section.topics.map(t => t.name).join(" · ")}</p>
        </section>)}</div>
        <p>One timer covers all sections. Skip and return freely. Correct answers earn one point each, with no penalty for guessing.</p>
        <p>The clock keeps running during refreshes. Answers submit automatically at zero. This tab keeps your latest attempt separate from practice and mock scores.</p>
        <button id="assessment" onClick={begin}>Start assessment</button>
        <p>Already have a plan? <Link href="/roadmap">Open saved roadmap</Link></p>
      </> : attempt.status !== "active" ? <Results attempt={attempt} restart={begin} /> : <>
        <div className={styles.row}>
          <strong>{answered} of {questions.length} answered</strong>
          <strong role="timer" aria-label="Time remaining">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</strong>
        </div>
        <progress aria-label="Answered" value={answered} max={questions.length} />
        {confirming ? <>
          <h1>Submit assessment?</h1>
          <p>{questions.length - answered} unanswered. You cannot change answers after submission.</p>
          <div className={styles.row}>
            <button onClick={() => act({ type: "finish" })}>Confirm submission</button>
            <button className="secondary" onClick={() => setConfirming(false)}>Keep working</button>
          </div>
        </> : <>
          <small>Question {index + 1} of {questions.length} · {q.section.name}</small>
          <h1 className={styles.title}>{q.topic.name}</h1>
          <fieldset key={index}>
            <legend>{q.prompt}</legend>
            {q.options.map((option, i) => <label key={option}>
              <input type="radio" name="answer" checked={attempt.answers[index] === i}
                onChange={() => act({ type: "pick", value: i })} />{option}
            </label>)}
          </fieldset>
          <div className={styles.row}>
            <button className="secondary" disabled={!index} onClick={() => act({ type: "go", index: index - 1 })}>Previous</button>
            <button className="secondary" disabled={attempt.answers[index] === null}
              onClick={() => act({ type: "pick", value: null })}>Clear answer</button>
            {index < questions.length - 1 && <button onClick={() => act({ type: "go", index: index + 1 })}>Next</button>}
          </div>
          <h2>Jump to question</h2>
          <small>Green with a check mark means answered.</small>
          <div className={styles.map}>{attempt.answers.map((answer, i) => <button
            key={i} className={answer === null ? "secondary" : undefined}
            aria-label={"Question " + (i + 1) + (answer === null ? ", unanswered" : ", answered")}
            aria-current={i === index ? "step" : undefined}
            onClick={() => act({ type: "go", index: i })}>{i + 1}{answer !== null && "✓"}</button>)}</div>
          <button onClick={() => setConfirming(true)}>Review and submit</button>
        </>}
      </>}
    </div>
  </main>;
}
