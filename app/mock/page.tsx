"use client";

import { useCallback, useEffect, useState } from "react";
import { quizzes, type Quiz } from "@/lib/catalog";

import { useAccount } from "@/lib/account";
const duration = 8 * 60 * 1000;
type Session = {
  ids: string[];
  end: number;
  answers: Record<string, number>;
  finished: boolean;
};

function draw(pool: Quiz[]) {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 3).map((q) => q.id);
}

function restore(key: string): Session | null {
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  const s = JSON.parse(raw);
  if (
    !s ||
    !Array.isArray(s.ids) ||
    s.ids.length !== 6 ||
    new Set(s.ids).size !== 6 ||
    !s.ids.every((id: unknown) => quizzes.some((q) => q.id === id)) ||
    !Number.isFinite(s.end) ||
    typeof s.finished !== "boolean" ||
    !s.answers ||
    typeof s.answers !== "object" ||
    Array.isArray(s.answers)
  )
    return null;
  for (const [id, value] of Object.entries(s.answers)) {
    const q = quizzes.find((q) => q.id === id);
    if (
      !s.ids.includes(id) ||
      !q ||
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < 0 ||
      value >= q.options.length
    )
      return null;
  }
  return s;
}

function remaining(end: number) {
  return Math.max(0, Math.ceil((end - Date.now()) / 1000));
}

// Owns the ticking state so only this component re-renders while the clock
// runs, and only when the displayed second changes. The absolute deadline
// stays the source of truth.
function Countdown({ end, onExpire }: { end: number; onExpire: () => void }) {
  const [seconds, setSeconds] = useState(() => remaining(end));
  useEffect(() => {
    const clock = window.setInterval(() => {
      if (Date.now() >= end) {
        window.clearInterval(clock);
        onExpire();
        return;
      }
      setSeconds(remaining(end));
    }, 250);
    return () => window.clearInterval(clock);
  }, [end, onExpire]);
  return (
    <div className="clock">
      <strong>Time remaining</strong>{" "}
      <span>
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </span>
    </div>
  );
}

export default function Mock() {
  const { user, loading } = useAccount();
  const key = user ? `openflow.mock.v1.${user.id}` : "openflow.mock.v1";
  const [session, setSession] = useState<Session | null>(null);
  const [expired, setExpired] = useState(false);
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    if (loading) return;
    let restored: Session | null = null;
    try {
      restored = restore(key);
    } catch {
      setWarning("Session storage is unavailable or unreadable.");
    }
    setSession(restored);
    setExpired(restored !== null && Date.now() >= restored.end);
    setReady(true);
  }, [key, loading]);
  const active = session !== null && !session.finished && !expired;
  const expire = useCallback(() => setExpired(true), []);
  function save(s: Session) {
    setSession(s);
    try {
      sessionStorage.setItem(key, JSON.stringify(s));
    } catch {
      setWarning("Keep this page open. This browser could not save the mock.");
    }
  }
  function start() {
    const time = Date.now();
    setExpired(false);
    save({
      ids: [
        ...draw(quizzes.filter((q) => q.track === "Aptitude")),
        ...draw(quizzes.filter((q) => q.track === "CS fundamentals")),
      ],
      end: time + duration,
      answers: {},
      finished: false,
    });
  }
  function choose(id: string, value: number) {
    if (!session || session.finished) return;
    if (Date.now() >= session.end) {
      setExpired(true);
      return;
    }
    save({ ...session, answers: { ...session.answers, [id]: value } });
  }
  const questions =
    session?.ids.map((id) => quizzes.find((q) => q.id === id)!) ?? [];
  const score = questions.filter(
    (q) => session?.answers[q.id] === q.answer,
  ).length;
  const answeredCount = questions.filter(
    (q) => session?.answers[q.id] !== undefined,
  ).length;
  return (
    <main className="wrap narrow">
      <h1>Placement mock</h1>
      {warning && <p role="status">{warning}</p>}
      {!ready ? (
        <p>Loading session…</p>
      ) : !session ? (
        <>
          <p>
            Three aptitude questions and three CS questions. You have eight
            minutes. Each correct answer earns one point. Unanswered questions
            earn zero.
          </p>
          <button onClick={start}>Begin mock</button>
        </>
      ) : (
        <>
          {active ? (
            <Countdown key={session.end} end={session.end} onExpire={expire} />
          ) : (
            <section className="feedback" aria-live="polite">
              <h2>
                Your score · {score} / {questions.length}
              </h2>
              <p>
                {Object.keys(session.answers).length} questions answered. Review
                your responses below.
              </p>
              <button onClick={start}>Start another mock</button>
            </section>
          )}
          <nav className="mock-nav" aria-label="Mock questions">
            <ol>
              {questions.map((q, index) => {
                const answered = session.answers[q.id] !== undefined;
                return (
                  <li key={q.id}>
                    <a
                      href={`#mock-question-${index + 1}`}
                      className={answered ? "mock-nav-link is-answered" : "mock-nav-link"}
                    >
                      {answered && <span aria-hidden="true">{"✓ "}</span>}
                      {index + 1}
                      <span className="mock-sr-only">
                        {answered ? ", answered" : ", not answered"}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ol>
            <p className="mock-nav-summary" aria-live="polite">
              {answeredCount} of {questions.length} answered
            </p>
          </nav>
          {questions.map((q, index) => (
            <section
              className="mock-item"
              id={`mock-question-${index + 1}`}
              key={q.id}
            >
              <small className="mock-question-meta">
                <span className="mock-question-count">{index + 1} of 6</span>
                <span>{q.topic}</span>
              </small>
              <h2>{q.title}</h2>
              <p>{q.prompt}</p>
              {active ? (
                <fieldset>
                  <legend>Choose one answer</legend>
                  {q.options.map((option, i) => (
                    <label
                      key={option}
                      className={
                        session.answers[q.id] === i ? "option is-selected" : "option"
                      }
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={session.answers[q.id] === i}
                        onChange={() => choose(q.id, i)}
                      />
                      {option}
                    </label>
                  ))}
                </fieldset>
              ) : (
                <>
                  <p>
                    Your answer ·{" "}
                    {q.options[session.answers[q.id]] ?? "Unanswered"}
                  </p>
                  <strong>Correct answer · {q.options[q.answer]}</strong>
                  <p>{q.explanation}</p>
                </>
              )}
            </section>
          ))}
          {active && (
            <button
              className="mock-finish"
              onClick={() => save({ ...session, finished: true })}
            >
              Finish and review
            </button>
          )}
        </>
      )}
    </main>
  );
}
