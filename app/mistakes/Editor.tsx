"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useStudyItems, type StudyStore } from "@/lib/study-items";
import { useAccount } from "@/lib/account";
import type { Question } from "@/lib/catalog";
import { categories, notebookPrefix, parseEntry, queueExercise, type Entry } from "./entries";
import styles from "./notebook.module.css";

export function PracticeNote({ question }: { question: Question }) {
  const { loading, user } = useAccount();
  const cloud = useStudyItems(user?.id, "note:" + question.id);
  if (loading) return null;
  const storageKey = notebookPrefix(user?.id) + question.id;
  return <div className={styles.practice}>
    <Link href="/mistakes">Mistake notebook</Link>
    {cloud.error && <p role="alert">{cloud.error} <button onClick={cloud.refresh}>Reload account note</button></p>}
    {cloud.ready && <Editor key={storageKey} question={question} storageKey={storageKey} guest={!user} cloud={user ? cloud : undefined} />}
  </div>;
}

export function Editor({ question, storageKey, guest, onChange, cloud }: {
  cloud?: StudyStore;
  question: Question;
  storageKey: string;
  guest: boolean;
  onChange?: () => void;
}) {
  const remoteKey = "note:" + question.id;
  const item = cloud?.items.get(remoteKey);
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
      const raw = item ? JSON.stringify(item.payload) : localStorage.getItem(storageKey);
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
  }, [storageKey, editing, removing, item]);

  async function save(next: Entry | null) {
    if (cloud && (item || next !== null)) {
      if (!await cloud.write(remoteKey, next, item?.revision)) return;
      // Retire only the exact legacy copy that was deliberately saved.
      if (!item && snapshot !== null) {
        try {
          if (localStorage.getItem(storageKey) === snapshot) localStorage.removeItem(storageKey);
        } catch { /* Account save succeeded even if this browser cannot remove the old copy. */ }
      }
      setEntry(next);
      setEditing(false);
      setRemoving(false);
      return;
    }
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
    {cloud && !item && entry && <p>Browser-only note. Edit and save to move it to your account.</p>}
    <fieldset disabled={cloud?.busy} style={{ minWidth: 0, margin: 0 }}>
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
      <small>{note.length}/1000 · Optional. {guest ? "Saved only in this browser." : "Save to your private account."}</small>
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
          {entry && (!cloud || item) && <button onClick={() => save({ ...entry, resolved: !entry.resolved })}>
            {entry.resolved ? "Reopen" : "Mark resolved"}
          </button>}
          {guest && <button className="secondary" onClick={() => setMessage(queueExercise(question))}>Add to review queue</button>}
          {entry && <button className="secondary" onClick={() => setRemoving(true)}>Delete note</button>}
        </>}
      </div>
    </>}
    </fieldset>
    {message && <p role="status">{message}</p>}
    {conflict && <button onClick={() => { setEditing(false); setRemoving(false); load(); }}>Load latest note</button>}
  </div>;
}
