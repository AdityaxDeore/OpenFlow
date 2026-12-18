"use client";

import { useEffect, useRef, useState } from "react";
import { auth } from "./account";

export type Item = { item_key: string; revision: string; payload: unknown };
const fields = "item_key,revision,payload";
const stale = "This item changed on another device. Copy any draft, then reload the latest version.";

export function useStudyItems(learner: string | undefined, scope: string) {
  const [items, setItems] = useState(new Map<string, Item>());
  const [ready, setReady] = useState(!learner);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const saving = useRef(false);

  useEffect(() => {
    if (!learner || !auth) return;
    const client = auth;
    const owner = learner;
    let active = true;
    setReady(false);
    setError("");
    async function load() {
      try {
        const rows = new Map<string, Item>();
        for (let offset = 0; ; offset += 100) {
          const query = client.from("study_items").select(fields).eq("learner_id", owner);
          const filtered = scope === "note:" ? query.like("item_key", "note:%") : query.eq("item_key", scope);
          const { data, error } = await filtered.order("item_key").range(offset, offset + 99);
          if (!active) return;
          if (error || !data) throw new Error();
          for (const row of data) rows.set(row.item_key, row);
          if (data.length < 100) break;
        }
        setItems(rows);
        setReady(true);
      } catch {
        if (active) setError("Could not load your account data. Your saved items have not been changed.");
      }
    }
    void load();
    return () => { active = false; };
  }, [learner, scope, reload]);

  async function write(key: string, value: unknown, revision?: string) {
    if (!auth || !learner || !ready || saving.current) return false;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const table = auth.from("study_items");
      const request = revision
        ? (value === null ? table.delete() : table.update({ payload: value }))
            .eq("learner_id", learner).eq("item_key", key).eq("revision", revision)
        : table.insert({ learner_id: learner, item_key: key, payload: value });
      const { data, error } = await request.select(fields);
      if (error?.code === "23505" || (!error && !data?.length)) {
        setError(stale);
        return false;
      }
      if (error || !data || data.length !== 1) throw new Error();
      const row = data[0];
      setItems(previous => {
        const next = new Map(previous);
        if (value === null) next.delete(key);
        else next.set(key, row);
        return next;
      });
      return true;
    } catch {
      setError("Save failed. Keep this page open and retry.");
      return false;
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }

  return { items, ready, busy, error, write, refresh: () => setReload(n => n + 1) };
}

export type StudyStore = ReturnType<typeof useStudyItems>;
