"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount } from "@/lib/account";
import type { Question } from "@/lib/catalog";
import { categories, notebookPrefix, parseEntry, queueExercise, type Entry } from "./entries";
import styles from "./notebook.module.css";

export function PracticeNote({ question }: { question: Question }) {
  const { loading, user } = useAccount();
  if (loading) return null;
  const storageKey = notebookPrefix(user?.id) + question.id;
  return <div className={styles.practice}>
    <Link href="/mistakes">Mistake notebook</Link>
    <Editor key={storageKey} question={question} storageKey={storageKey} guest={!user} />
  </div>;
}

export function Editor({ question, storageKey, guest, onChange }: {
  question: Question;
  storageKey: string;
  guest: boolean;
  onChange?: () => void;
}) {
  const [entry, setEntry] = useState<Entry | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [category, setCategory] = useState<Entry["category"]>("Concept gap");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [removing, setRemoving] = useState(false);
  const [conflict, setConflict] = useState(false);

  function load() {
    try {
      const raw = localStorage.getItem(storageKey);
      setSnapshot(raw);
      setEntry(parseEntry(raw));
      setConflict(false);
      setMessage(raw !== null && !parseEntry(raw) ? "Damaged note. Saving a new note will replace it." : "");
    } catch { setMessage("Cannot read notebook storage. Check browser permissions."); }
  }

  useEffect(() => {
    if (!editing && !removing) load();
    function sync(event: StorageEvent) {
      if ((event.key === storageKey || event.key === null) && !editing && !removing) load();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey, editing, removing]);

  function save(next: Entry | null) {
    try {
      if (localStorage.getItem(storageKey) !== snapshot) {
        setConflict(true);
        setMessage("This note changed in another tab. Copy your draft before loading the latest note.");
        return;
      }
      const raw = next && JSON.stringify(next);
      if (raw === null) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, raw);
      setEntry(next);
      setSnapshot(raw);
      setEditing(false);
      setRemoving(false);
      setConflict(false);
      onChange?.();
    } catch { setMessage("Could not save. Keep this page open and retry."); }
  }

  return <div className={styles.editor}>
    {editing ? <form onSubmit={event => {
      event.preventDefault();
      save({ category, note: note.trim(), resolved: entry?.resolved ?? false });
    }}>
      <label>Mistake type
        <select value={category} onChange={e => setCategory(e.target.value as Entry["category"])}>
          {categories.map(c => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label>What will you do differently?
        <textarea maxLength={1000} rows={3} value={note} onChange={e => setNote(e.target.value)}
          placeholder="For example, convert minutes to hours before multiplying." />
      </label>
      <small>{note.length}/1000 · Optional. Saved only in this browser.</small>
      <div className={styles.actions}>
        <button disabled={conflict}>Save mistake</button>
        <button type="button" className="secondary" onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </form> : <>
      {entry && <>
        <strong>{entry.category} · {entry.resolved ? "Resolved" : "Open"}</strong>
        {entry.note && <p className={styles.note}>{entry.note}</p>}
      </>}
      <div className={styles.actions}>
        {removing ? <>
          <button onClick={() => save(null)}>Confirm deletion</button>
          <button className="secondary" onClick={() => setRemoving(false)}>Cancel</button>
        </> : <>
          <button className="secondary" onClick={() => {
            setNote(entry?.note ?? "");
            setCategory(entry?.category ?? "Concept gap");
            setEditing(true);
          }}>{entry ? "Edit note" : "Log mistake"}</button>
          {entry && <button onClick={() => save({ ...entry, resolved: !entry.resolved })}>
            {entry.resolved ? "Reopen" : "Mark resolved"}
          </button>}
          {guest && <button className="secondary" onClick={() => setMessage(queueExercise(question))}>Add to review queue</button>}
          {entry && <button className="secondary" onClick={() => setRemoving(true)}>Delete note</button>}
        </>}
      </div>
    </>}
    {message && <p role="status">{message}</p>}
    {conflict && <button onClick={() => { setEditing(false); setRemoving(false); load(); }}>Load latest note</button>}
  </div>;
}
