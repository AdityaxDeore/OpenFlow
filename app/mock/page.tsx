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

/**
 * A queue of questions to retry after an attempt is over. It is stored beside the
 * session but never replaces it, so the original score and deadline stay readable
 * while the retry is in progress (issue #30).
 */
type Retry = {
  ids: string[];
  answers: Record<string, number>;
  originScore: number;
  originTotal: number;
  originEnd: number;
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
    s.ids.filter((id: unknown) => quizzes.some(q => q.id === id && q.track === "Aptitude")).length !== 3 ||
    !Number.isSafeInteger(s.end) || s.end <= 0 || s.end > Date.now() + duration ||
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

// Restore only retries belonging to the completed mock for this learner.
function restoreRetry(key: string, session: Session): Retry | null {
  const raw = sessionStorage.getItem(`${key}.retry`);
  if (!raw) return null;
  const r = JSON.parse(raw);
  if (
    !r || !Array.isArray(r.ids) ||
    r.originEnd !== session.end || r.originTotal !== session.ids.length ||
    !r.answers || typeof r.answers !== "object" || Array.isArray(r.answers)
  ) return null;

  const missed = quizzes.filter(
    q => session.ids.includes(q.id) && session.answers[q.id] !== q.answer,
  );
  const score = session.ids.length - missed.length;
  if (!missed.length || r.originScore !== score) return null;

  const pending = new Set(r.ids);
  const answers: Record<string, number> = {};
  const ids: string[] = [];
  for (const id of session.ids) {
    const q = missed.find(item => item.id === id);
    if (!q) continue;
    const value: unknown = r.answers[id];
    if (typeof value === "number" && Number.isInteger(value) &&
        value >= 0 && value < q.options.length) {
      answers[id] = value;
      if (value === q.answer) continue;
    }
    // A missing ID without a correct retry is not evidence of completion.
    if (!pending.has(id)) return null;
    ids.push(id);
  }
  return { ids, answers, originScore: score, originTotal: session.ids.length, originEnd: session.end };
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
  if (loading) return <main className="wrap narrow">Loading session…</main>;
  return <MockSession key={key} storageKey={key} />;
}

function MockSession({ storageKey: key }: { storageKey: string }) {
  const retryKey = `${key}.retry`;
  const [session, setSession] = useState<Session | null>(null);
  const [retry, setRetry] = useState<Retry | null>(null);
  const [expired, setExpired] = useState(false);
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    let restored: Session | null = null;
    let queue: Retry | null = null;
    try {
      restored = restore(key);
      if (restored && (restored.finished || Date.now() >= restored.end)) {
        queue = restoreRetry(key, restored);
      }
    } catch {
      setWarning("Session storage is unavailable or unreadable.");
    }
    setSession(restored);
    setRetry(queue);
    setExpired(restored !== null && Date.now() >= restored.end);
    setReady(true);
  }, [key]);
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
  function saveRetry(r: Retry) {
    setRetry(r);
    try {
      // The queue lives in the same tab as the attempt, so a refresh restores it
      // and a new tab starts clean.
      sessionStorage.setItem(retryKey, JSON.stringify(r));
    } catch {
      setWarning("Keep this page open. This browser could not save the retry queue.");
    }
  }
  function clearRetry() {
    setRetry(null);
    try {
      sessionStorage.removeItem(retryKey);
    } catch {
      // Nothing to clean up if storage is unavailable.
    }
  }
  function start() {
    const time = Date.now();
    setExpired(false);
    clearRetry();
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
  // Missed covers both wrong and unanswered: an attempt that ran out of time
  // leaves questions the learner never got to, and those belong in the queue.
  const missed = questions.filter((q) => session?.answers[q.id] !== q.answer);
  const retryQuestions = retry
    ? retry.ids.map((id) => quizzes.find((q) => q.id === id)!).filter(Boolean)
    : [];
  // A question leaves `ids` the moment it is answered correctly, but its recorded
  // answer stays for this render so the learner sees the confirmation instead of a
  // row silently vanishing (issue #30).
  const clearedRetries = retry
    ? Object.keys(retry.answers)
        .filter((id) => !retry.ids.includes(id))
        .map((id) => quizzes.find((q) => q.id === id))
        .filter((q): q is Quiz => Boolean(q))
    : [];

  function beginRetry() {
    if (!session) return;
    saveRetry({
      ids: missed.map((q) => q.id),
      answers: {},
      originScore: score,
      originTotal: questions.length,
      originEnd: session.end,
    });
  }

  function answerRetry(id: string, value: number) {
    if (!retry) return;
    const q = quizzes.find((x) => x.id === id);
    if (!q) return;
    // A correct retry retires the question; an incorrect one stays queued with
    // the answer recorded, so the learner can see what they picked and try again.
    const ids = value === q.answer ? retry.ids.filter((x) => x !== id) : retry.ids;
    saveRetry({ ...retry, ids, answers: { ...retry.answers, [id]: value } });
  }
  const answeredCount = questions.filter(
    (q) => session?.answers[q.id] !== undefined,
  ).length;
  return (
    <main className="wrap narrow">
      <h1>Placement mock</h1>
      {warning && <p role="status">{warning}</p>}
      {retry && (
        <section className="feedback" aria-live="polite">
          <h2>Retrying missed questions</h2>
          <p>
            Original score {retry.originScore} / {retry.originTotal} · original
            deadline {new Date(retry.originEnd).toLocaleString()}
          </p>
          <p>
            {retry.ids.length === 0
              ? "Queue cleared — every missed question has been answered correctly."
              : `${retry.ids.length} ${retry.ids.length === 1 ? "question" : "questions"} left in the queue.`}
          </p>
          {retryQuestions.map((q) => {
            const picked = retry.answers[q.id];
            const answered = picked !== undefined;
            const correct = answered && picked === q.answer;
            return (
              <div className="mock-item" key={`retry-${q.id}`}>
                <small>{q.topic}</small>
                <h3>{q.title}</h3>
                <p>{q.prompt}</p>
                {answered ? (
                  <>
                    <p>Your answer · {q.options[picked] ?? "Unanswered"}</p>
                    <strong>
                      {correct
                        ? "Correct — removed from the queue"
                        : `Correct answer · ${q.options[q.answer]}`}
                    </strong>
                    {!correct && (
                      <>
                        <p>{q.explanation}</p>
                        <button
                          type="button"
                          onClick={() => {
                            const answers = { ...retry.answers };
                            delete answers[q.id];
                            saveRetry({ ...retry, answers });
                          }}
                        >
                          Try this one again
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <fieldset>
                    <legend>Choose one answer</legend>
                    {q.options.map((option, i) => (
                      <label key={option} className="option">
                        <input
                          type="radio"
                          name={`retry-${q.id}`}
                          checked={false}
                          onChange={() => answerRetry(q.id, i)}
                        />
                        {option}
                      </label>
                    ))}
                  </fieldset>
                )}
              </div>
            );
          })}
          {clearedRetries.map((q) => (
            <div className="mock-item" key={`cleared-${q.id}`}>
              <small>{q.topic}</small>
              <h3>{q.title}</h3>
              <strong>Correct — removed from the queue</strong>
            </div>
          ))}
          <button type="button" onClick={clearRetry}>
            Close retry queue
          </button>
        </section>
      )}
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
              <ul aria-label="Per-track breakdown">
                {Array.from(new Set(questions.map((q) => q.track))).map((track) => {
                  const trackQuestions = questions.filter((q) => q.track === track);
                  const trackCorrect = trackQuestions.filter(
                    (q) => session.answers[q.id] === q.answer,
                  ).length;
                  const trackIncorrect = trackQuestions.filter(
                    (q) =>
                      session.answers[q.id] !== undefined &&
                      session.answers[q.id] !== q.answer,
                  ).length;
                  const trackUnanswered = trackQuestions.filter(
                    (q) => session.answers[q.id] === undefined,
                  ).length;
                  return (
                    <li key={track}>
                      {track}: {trackCorrect} correct, {trackIncorrect} incorrect,{" "}
                      {trackUnanswered} unanswered
                    </li>
                  );
                })}
              </ul>
              <button onClick={start}>Start another mock</button>
              {missed.length > 0 && (
                <button type="button" onClick={beginRetry}>
                  {retry ? "Restart retry queue" : `Retry ${missed.length} missed`}
                </button>
              )}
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

