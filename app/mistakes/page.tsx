"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "@/lib/account";
import { catalog, isDrill } from "@/lib/catalog";
import { useStudyItems } from "@/lib/study-items";
import { useProgress } from "@/lib/progress";
import { categories, notebookPrefix, parseEntry, type Entry } from "./entries";
import { Editor } from "./Editor";
import styles from "./notebook.module.css";

export default function Mistakes() {
  const { user, loading } = useAccount();
  const prefix = notebookPrefix(user?.id);
  return loading ? <main className="wrap narrow">Loading notebook…</main>
    : <Notebook key={prefix} prefix={prefix} learner={user?.id} />;
}

function Notebook({ prefix, learner }: { prefix: string; learner?: string }) {
  const guest = !learner;
  const cloud = useStudyItems(learner, "note:");
  const { answers, ready, warning, retryLoad } = useProgress();
  const [notes, setNotes] = useState(new Map<string, Entry>());
  const [notice, setNotice] = useState("");
  const [status, setStatus] = useState("All");
  const [filter, setFilter] = useState("All types");
  const [search, setSearch] = useState("");

  function refresh() {
    try {
      const next = new Map<string, Entry>();
      let damaged = false;
      for (const q of catalog) {
        const item = cloud.items.get("note:" + q.id);
        let raw: string | null = null;
        if (item) raw = JSON.stringify(item.payload);
        else {
          try { raw = localStorage.getItem(prefix + q.id); }
          catch { if (guest) throw new Error(); }
        }
        const entry = parseEntry(raw);
        if (entry) next.set(q.id, entry);
        else if (raw !== null) damaged = true;
      }
      setNotes(next);
      setNotice(damaged ? "Some damaged notes could not be displayed." : "");
    } catch { setNotice("Notebook storage is unavailable in this browser."); }
  }

  useEffect(() => {
    refresh();
    function sync(event: StorageEvent) {
      if (event.key === null || event.key.startsWith(prefix)) refresh();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [prefix, cloud.items, guest]);

  const rows = catalog.flatMap(q => {
    const entry = notes.get(q.id);
    const missed = !isDrill(q) && answers[q.id] !== undefined && answers[q.id] !== q.answer;
    return entry || missed ? [{ q, entry, missed }] : [];
  });
  const resolved = rows.filter(row => row.entry?.resolved).length;
  const visible = rows.filter(({ q, entry }) =>
    (status === "All" || (status === "Resolved" ? entry?.resolved : !entry?.resolved)) &&
    (filter === "All types" || (entry?.category ?? "Unclassified") === filter) &&
    [q.title, q.topic, q.track, entry?.note].join(" ").toLowerCase().includes(search.trim().toLowerCase()));

  return <main className={"wrap narrow " + styles.page}>
    <Link href="/study">← Study tools</Link>
    <h1>Mistake notebook</h1>
    <p>Missed practice quizzes appear here until you retry. Log a mistake to keep it after a retry or to record a coding error.</p>
    <p>{guest ? "Guest notes stay in this browser." : "Saved account notes sync across devices. Browser-only notes stay local until you choose to save them."} Resolving a note leaves your score and revision schedule unchanged.</p>
    {guest && <p>Schedule a review here, then rate your recall in the <Link href="/study">guest review queue</Link>.</p>}
    {!cloud.ready && !cloud.error && <p>Loading account notes…</p>}
    {cloud.error && <p role="alert">{cloud.error} <button onClick={cloud.refresh}>Reload account notes</button></p>}
    {notice && <p role="alert">{notice}</p>}
    {warning && <p role="alert">{warning} {!ready && <button onClick={retryLoad}>Retry</button>}</p>}
    <div className={styles.counts} aria-live="polite">
      <strong>{rows.length - resolved} open</strong>
      <span>{resolved} resolved</span>
      <span>{notes.size} saved</span>
    </div>
    <div className={styles.filters}>
      <label>Search notebook<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Topic, title or note" /></label>
      <label>Status<select value={status} onChange={e => setStatus(e.target.value)}>
        <option>All</option><option>Open</option><option>Resolved</option>
      </select></label>
      <label>Category<select value={filter} onChange={e => setFilter(e.target.value)}>
        {["All types", "Unclassified", ...categories].map(c => <option key={c}>{c}</option>)}
      </select></label>
    </div>
    {!ready && !warning && <p>Loading practice answers…</p>}
    {ready && cloud.ready && !rows.length && <p>Your notebook is empty. <Link href="/dashboard">Choose an exercise</Link></p>}
    {rows.length > 0 && !visible.length && <p>No matching exercises. <button className="secondary" onClick={() => {
      setStatus("All"); setFilter("All types"); setSearch("");
    }}>Clear filters</button></p>}
    {cloud.ready && visible.map(({ q, entry, missed }) => <article key={q.id} className={styles.card}>
      <small>{q.track} · {q.topic}</small>
      <h2><Link href={"/practice/" + q.id} prefetch={false}>{q.title}</Link></h2>
      {missed && <p>Last answer incorrect{entry ? "" : " · Unclassified"}</p>}
      <Editor storageKey={prefix + q.id} question={q} guest={guest} cloud={guest ? undefined : cloud} onChange={refresh} />
    </article>)}
  </main>;
}
