import assert from "node:assert/strict";
import test from "node:test";
import { isGuestProgressKey, readGuestAnswers, writeGuestAnswer } from "../lib/guest-progress.ts";

const legacyKey = "openflow.practice.v1";
const ids = ["first", "second", "legacy"];
const read = storage => readGuestAnswers(storage, ids);

function localStorageTabs() {
  const entries = new Map([[legacyKey, JSON.stringify({ legacy: true })]]);
  const writes = [];
  const tab = () => ({
    getItem: key => entries.get(key) ?? null,
    setItem(key, value) { entries.set(key, value); writes.push(key); },
  });
  return { tab, writes };
}

test("reproduces the legacy lost update when both tabs read before writing", () => {
  const { tab } = localStorageTabs();
  const a = tab();
  const b = tab();
  const snapshotA = JSON.parse(a.getItem(legacyKey));
  const snapshotB = JSON.parse(b.getItem(legacyKey));
  a.setItem(legacyKey, JSON.stringify({ ...snapshotA, first: 0 }));
  b.setItem(legacyKey, JSON.stringify({ ...snapshotB, second: true }));
  assert.deepEqual(read(a), { legacy: true, second: true });
});

test("independent writes from stale tabs survive and are visible after reload", () => {
  const { tab, writes } = localStorageTabs();
  const a = tab();
  const b = tab();
  assert.deepEqual(read(a), { legacy: true });
  assert.deepEqual(read(b), { legacy: true });

  writeGuestAnswer(a, "first", 0);
  writeGuestAnswer(b, "second", true);
  const expected = { first: 0, second: true, legacy: true };
  assert.deepEqual(read(a), expected);
  assert.deepEqual(read(b), expected);
  assert.deepEqual(read(tab()), expected);
  assert.equal(new Set(writes).size, 2);
  assert.ok(writes.every(key => key !== legacyKey && isGuestProgressKey(key)));
  assert.deepEqual(JSON.parse(a.getItem(legacyKey)), { legacy: true });
});

test("clearing an exercise masks its legacy value without removing other answers", () => {
  const { tab } = localStorageTabs();
  const a = tab();
  writeGuestAnswer(a, "legacy");
  writeGuestAnswer(tab(), "second", true);
  assert.deepEqual(read(tab()), { second: true });
  writeGuestAnswer(a, "legacy", 0);
  assert.deepEqual(read(tab()), { second: true, legacy: 0 });
});

test("storage events for clear, legacy progress and new answers trigger a refresh", () => {
  assert.equal(isGuestProgressKey(null), true);
  assert.equal(isGuestProgressKey(legacyKey), true);
  assert.equal(isGuestProgressKey("openflow.practice.v2.answer:first"), true);
  assert.equal(isGuestProgressKey("unrelated-key"), false);
});
