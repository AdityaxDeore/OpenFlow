"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { catalog, tracks, isDrill } from "@/lib/catalog";
import { auth, useAccount } from "@/lib/account";
import { useProgress } from "@/lib/progress";
import { readFilters, writeFilters, type Filters } from "@/lib/practice-filters";

const searchIndex = catalog.map((question) => ({
  question,
  keywords: [
    question.title,
    question.topic,
    question.track,
    isDrill(question) ? question.level : "",
  ].join(" ").toLowerCase(),
}));

export default function Library({
  initialTrack,
  initialQuery,
  initialMissed,
}: {
  initialTrack?: string;
  initialQuery?: string;
  initialMissed?: boolean;
}) {
  const [track, setTrack] = useState(
    tracks.find((t) => t === initialTrack) ?? "All",
  );
  const [search, setSearch] = useState(initialQuery ?? "");
  const [review, setReview] = useState(initialMissed === true);

  /**
   * Mirror the filters into the address bar so a learner can copy the URL.
   * replaceState keeps Back meaningful instead of adding one entry per keystroke;
   * a track or missed-filter change is a deliberate navigation, so it gets an entry.
   */
  const commitFilters = useCallback((next: Filters, push: boolean) => {
    if (typeof window === "undefined") return;
    const { pathname, search, hash } = window.location;
    const query = writeFilters(search, next);
    const url = pathname + (query ? `?${query}` : "") + hash;
    if (pathname + search + hash === url) return;
    if (push) window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
  }, []);

  // Back, forward and a shared link all land here. Only the missed-question flag
  // travels, so the receiving browser still uses its own saved progress.
  useEffect(() => {
    const sync = () => {
      const next = readFilters(new URLSearchParams(window.location.search));
      setTrack(next.track);
      setSearch(next.search);
      setReview(next.review);
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  // A navigation that changes the server-rendered props without remounting this
  // component still has to move the controls.
  useEffect(() => {
    setTrack(tracks.find((t) => t === initialTrack) ?? "All");
    setSearch(initialQuery ?? "");
    setReview(initialMissed === true);
  }, [initialTrack, initialQuery, initialMissed]);
  const { user } = useAccount();
  const { answers, ready, warning, retryLoad } = useProgress();
  const status = (q: (typeof catalog)[number]) =>
    answers[q.id] === undefined
      ? "Unattempted"
      : isDrill(q)
        ? "Self-solved"
        : answers[q.id] === q.answer
          ? "Correct"
          : "Review";
  const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const visible = searchIndex.filter(
    ({ question: q, keywords }) =>
      (track === "All" || q.track === track) &&
      (!review || status(q) === "Review") &&
      terms.every((term) => keywords.includes(term)),
  );
  return (
    <main className="wrap">
      <h1>{user ? "Your practice dashboard" : "Practice library"}</h1>
      <p><Link href="/achievements">View achievements →</Link></p>
      {user && <p>{user.email ?? user.user_metadata.user_name}</p>}
      <p>
        {ready ? Object.keys(answers).length : "…"} of {catalog.length}{" "}
        exercises attempted · {user ? "Account progress" : "Progress saved in this browser"}
      </p>
      {warning && <p role="status">{warning} <button onClick={retryLoad}>Retry</button></p>}
      {!user && auth && <p><Link href="/account">Sign in to save progress across devices →</Link></p>}
      {user && ready && <section aria-label="Personal progress" className="personal">
        {tracks.map(t => {
          const items = catalog.filter(q => q.track === t);
          const solved = items.filter(q => ["Correct", "Self-solved"].includes(status(q))).length;
          const next = items.find(q => status(q) === "Review") ?? items.find(q => status(q) === "Unattempted");
          return <div key={t}><h2>{t}</h2><p>{solved} of {items.length} solved</p>
            {next ? <Link href={`/practice/${next.id}`}>{status(next) === "Review" ? "Review" : "Practice"} · {next.title}</Link> : <strong>Track complete</strong>}
          </div>;
        })}
      </section>}
      <div className="filters">
        <label>
          Track
          <select
            value={track}
            onChange={(e) => {
              const nextTrack = e.target.value;
              setTrack(nextTrack);
              commitFilters({ track: nextTrack, search, review }, true);
            }}
          >
            {["All", ...tracks].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Find an exercise
          <input
            type="search"
            placeholder="Search title, topic, track or level"
            value={search}
            onChange={(e) => {
              const nextSearch = e.target.value;
              setSearch(nextSearch);
              // One history entry per keystroke would make Back useless.
              commitFilters({ track, search: nextSearch, review }, false);
            }}
          />
        </label>
        <label className="inline">
          <input
            type="checkbox"
            checked={review}
            onChange={(e) => {
              const nextReview = e.target.checked;
              setReview(nextReview);
              commitFilters({ track, search, review: nextReview }, true);
            }}
          />{" "}
          Missed questions
        </label>
      </div>
      <p aria-live="polite">
        {visible.length} {visible.length === 1 ? "exercise" : "exercises"}
      </p>
      <ul className="list">
        {visible.map(({ question: q }) => (
          <li key={q.id}>
            {/* The list can hold every exercise in the bank, and an automatic
                prefetch for each one that scrolls into view costs more than the
                navigation it saves. Click and keyboard Enter still navigate. */}
            <Link href={`/practice/${q.id}`} prefetch={false}>
              <div>
                <small>
                  {q.track} / {q.topic}
                  {isDrill(q) && ` / ${q.level}`}
                </small>
                <strong>{q.title}</strong>
              </div>
              <span>{ready ? status(q) : "…"} →</span>
            </Link>
          </li>
        ))}
      </ul>
      {!visible.length && (
        <p>
          Try a different track or search term, or turn off the missed-question
          filter.{" "}
          <button
            type="button"
            onClick={() => {
              setTrack("All");
              setSearch("");
              setReview(false);
            }}
          >
            Clear filters
          </button>
        </p>
      )}
    </main>
  );
}
