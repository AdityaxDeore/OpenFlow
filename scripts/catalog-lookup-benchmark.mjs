// Node 22. Compare the exercise lookup used before the catalogue index with the
// indexed lookup added in #55, on a synthetic catalogue.
//
//   npm run bench:catalog
//   npm run bench:catalog -- 200000 7
//
// Arguments: catalogue size (default 100000) and rounds (default 5).
//
// This is a microbenchmark of the lookup algorithms on this machine. It says
// nothing about end-user page speed: the real bank holds 45 exercises, where
// either approach is faster than a network round trip. Do not read it as proof
// of a user-visible improvement.
import { performance } from "node:perf_hooks";

const size = Number(process.argv[2] ?? 100000);
const rounds = Number(process.argv[3] ?? 5);
const trackNames = ["DSA", "Aptitude", "CS fundamentals"];

function buildCatalog(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: "exercise-" + index,
    track: trackNames[index % trackNames.length],
    title: "Exercise " + index,
  }));
}

const catalog = buildCatalog(size);

// Index shaped exactly like lib/catalog.ts: one pass, first entry wins.
const byId = new Map();
catalog.forEach((question, position) => {
  if (!byId.has(question.id)) byId.set(question.id, { question, position });
});

// Previous implementation in app/practice/[id]/page.tsx.
const scanFind = (id) => catalog.find((item) => item.id === id);
const scanNext = (id) => {
  const q = scanFind(id);
  if (!q) return undefined;
  const sameTrack = catalog.filter((item) => item.track === q.track);
  return sameTrack[sameTrack.indexOf(q) + 1]?.id;
};

// Indexed implementation in lib/catalog.ts.
const indexFind = (id) => byId.get(id)?.question;
const indexNext = (id) => {
  const entry = byId.get(id);
  if (!entry) return undefined;
  for (let position = entry.position + 1; position < catalog.length; position += 1) {
    if (catalog[position].track === entry.question.track) return catalog[position].id;
  }
  return undefined;
};

// Deterministic targets: every 97th ID plus one absent ID, so both lookups miss
// and hit, and repeated runs use the same input.
const targets = [];
for (let index = 0; index < size; index += 97) targets.push(catalog[index].id);
targets.push("exercise-missing");

function time(fn) {
  const start = performance.now();
  fn();
  return performance.now() - start;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function run(label, fn, operations) {
  for (let index = 0; index < 5; index += 1) fn(); // warm up so timing measures steady state
  const samples = [];
  for (let index = 0; index < rounds; index += 1) samples.push(time(fn));
  const perOperation = (median(samples) * 1e6) / operations;
  return { label, perOperation };
}

const operationsPerRound = targets.length;
const results = [
  run("scan: catalog.find per lookup", () => { for (const id of targets) scanFind(id); }, operationsPerRound),
  run("index: Map.get per lookup", () => { for (const id of targets) indexFind(id); }, operationsPerRound),
  run("scan: filter + indexOf for next exercise", () => { for (const id of targets) scanNext(id); }, operationsPerRound),
  run("index: forward scan for next exercise", () => { for (const id of targets) indexNext(id); }, operationsPerRound),
];

console.log("Synthetic catalogue: " + size + " exercises, " + targets.length + " lookups per round, median of " + rounds + " rounds.");
console.log("Node " + process.version + " on " + process.platform + " " + process.arch + ".");
console.log("");
console.log("| Approach | ns per lookup | lookups per second |");
console.log("| --- | ---: | ---: |");
for (const { label, perOperation } of results) {
  console.log("| " + label + " | " + perOperation.toFixed(1) + " | " + Math.round(1e9 / perOperation).toLocaleString("en-US") + " |");
}

const [scanLookup, indexLookup, scanNextResult, indexNextResult] = results;
console.log("");
console.log("Lookup speedup: " + (scanLookup.perOperation / indexLookup.perOperation).toFixed(1) + "x");
console.log("Next-exercise speedup: " + (scanNextResult.perOperation / indexNextResult.perOperation).toFixed(1) + "x");
