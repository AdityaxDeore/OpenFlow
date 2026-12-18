"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { accountDay, fetchHistory } from "./account-history";
import { useAccount } from "@/lib/account";
import { useProgress } from "@/lib/progress";
import { achievements, dayNumber, prefix, readHistory, type Badge, type History } from "./rules";
import styles from "./badges.module.css";

function Medal({ badge }: { badge: Badge }) {
  const earned = badge.value >= badge.goal;
  const symbol = {
    Practice: "M7 12l3 3 7-7",
    Consistency: "M6 8h12v10H6z M9 6v4 M15 6v4 M6 12h12",
    Improvement: "M6 17l5-6 3 2 4-6 M13 7h5v5",
    "Self-reported": "M9 8l-4 4 4 4 M15 8l4 4-4 4 M13 6l-2 12",
  }[badge.kind];
  return <article className={earned ? styles.earned : styles.locked}>
    <div className={styles.row}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="47" height="47" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
        <path d="M12 1 22 6v12l-10 5-10-5V6z" />
        <path d={symbol} strokeWidth="1.6" />
      </svg>
      <small>{earned ? "Earned" : "In progress"} · {badge.kind}</small>
    </div>
    <h2>{badge.title}</h2>
    <p>{badge.requirement}</p>
    <progress aria-label={badge.title} value={Math.min(badge.value, badge.goal)} max={badge.goal} />
    <div className={styles.row}>
      <strong>{Math.min(badge.value, badge.goal)} / {badge.goal}</strong>
      {!earned && <Link href={badge.href} prefetch={false}>Continue →</Link>}
    </div>
  </article>;
}

export default function Achievements() {
  const { user, loading } = useAccount();
  const key = prefix(user?.id);
  return loading ? <main className="wrap">Loading achievements…</main> :
    <Collection key={key} storageKey={key} learner={user?.id} />;
}

function Collection({ storageKey, learner }: { storageKey: string; learner?: string }) {
  const { ready, warning, retryLoad, answers } = useProgress();
  const [history, setHistory] = useState<History | null>(null);
  const [today, setToday] = useState(0);
  const [issue, setIssue] = useState(false);
  const [retry, setRetry] = useState(0);
  const [filter, setFilter] = useState("All");
  useEffect(() => {
    let generation = 0;
    const clock = learner ? accountDay : dayNumber;
    let lastDay = clock();
    function sync() {
      const request = ++generation;
      const now = clock();
      lastDay = now;
      setToday(now);
      if (learner) {
        fetchHistory(learner).then(entries => {
          if (request !== generation) return;
          setHistory(entries);
          setIssue(false);
        }).catch(() => {
          if (request !== generation) return;
          setHistory(previous => previous ?? new Map());
          setIssue(true);
        });
        return;
      }
      try {
        setHistory(readHistory(localStorage, storageKey, now));
        setIssue(false);
      } catch {
        setHistory(previous => previous ?? new Map());
        setIssue(true);
      }
    }
    function onStorage(e: StorageEvent) {
      if (e.key === null || e.key.startsWith(storageKey)) sync();
    }
    sync();
    const interval = window.setInterval(() => { if (clock() !== lastDay) sync(); }, 60_000);
    if (learner) window.addEventListener("focus", sync);
    else window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", sync);
    return () => {
      generation++;
      window.removeEventListener("focus", sync);
      window.clearInterval(interval);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", sync);
    };
  }, [storageKey, learner, retry]);

  if (!ready || !history) return <main className="wrap">
    {warning ? <p role="alert">{warning} <button onClick={retryLoad}>Retry</button></p> : "Loading achievements…"}
  </main>;

  const { badges, correct, fixed, current, best, days } = achievements(answers, history, today);
  const earned = badges.filter(b => b.value >= b.goal).length;
  const visible = badges.filter(b => filter === "All" || (filter === "Earned") === (b.value >= b.goal));
  const formatter = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

  return <main className={"wrap " + styles.page}>
    <Link href="/dashboard">← Practice library</Link>
    <h1>Achievements</h1>
    <p>Earn badges by solving different practice quizzes, correcting mistakes and returning on consecutive days.</p>
    {warning && <p role="alert">{warning}</p>}
    {issue && <p role="alert">{learner ? "Account badge history is unavailable." : "Local badge history is unavailable."} Some milestones may be missing. <button onClick={() => setRetry(n => n + 1)}>Reload badges</button></p>}
    <section aria-label="Practice summary" className={styles.summary}>
      <div className={styles.stats}>
        <div><strong>{earned} / {badges.length}</strong>Badges earned</div>
        <div><strong>{correct}</strong>Quizzes solved</div>
        <div><strong>{fixed}</strong>Corrections</div>
        <div><strong>{current}</strong>Current streak</div>
      </div>
      <div className={styles.row}><h2>Last seven days</h2><span>Best streak · {best} days</span></div>
      <ol className={styles.week}>
        {Array.from({ length: 7 }, (_, i) => {
          const day = today - 6 + i;
          const active = days.has(day);
          return <li key={day} data-active={active}>
            <span aria-label={active ? "New quiz solved" : "No new quiz solved"} role="img">{active ? "✓" : "–"}</span>
            {i === 6 ? "Today" : formatter.format(day * 86_400_000)}
          </li>;
        })}
      </ol>
      <p>A day counts when you first solve a quiz in {learner ? "your account history (UTC)" : "this browser’s badge history"}. Repeating it adds no days. Yesterday’s streak stays active until today ends.</p>
    </section>
    <div className={styles.filters} role="group" aria-label="Filter badges">
      {["All", "Earned", "In progress"].map(label => <button key={label}
        className={filter === label ? undefined : "secondary"} aria-pressed={filter === label}
        onClick={() => setFilter(label)}>{label}</button>)}
    </div>
    <div className={styles.grid}>{visible.map(b => <Medal badge={b} key={b.title} />)}</div>
    {!visible.length && <p>{filter === "Earned" ? "No badges earned yet." : "All badges earned."} <Link href="/dashboard">Practise now</Link></p>}
    <h2>How progress counts</h2>
    <p>Existing correct practice answers count toward quiz totals. {learner
      ? "New signed-in quiz choices sync across devices. Your account keeps the first UTC day of each distinct choice, even after a retry. Previous browser-only activity is not uploaded."
      : "Guest streaks and corrections stay in this browser. Clearing site data removes this local history."}</p>
    <p>Only practice quizzes count toward graded badges. Mock tests and self-reported coding work are excluded. Undoing a self-solved drill updates the coding badge.</p>
  </main>;
}
