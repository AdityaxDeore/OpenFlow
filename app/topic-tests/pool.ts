import { quizzes } from "@/lib/catalog";

export const levels = ["Easy", "Medium", "Hard"] as const;
export type Level = typeof levels[number];
export type Item = {
  id: string; track: string; topic: string; level?: Level;
  prompt: string; options: string[]; answer: number; explanation: string;
};

// Editorial estimates for this builder only. New, unrated quizzes remain available in mixed tests.
const estimates: Record<Level, string[]> = {
  Easy: [
    "team-ratio", "pass-rate", "average-score", "loan-interest", "inference",
    "funnel-interview-conversion", "meridian-passage-main-claim", "tcp-stream",
    "oop-dispatch", "db-atomicity", "vm", "http-401-vs-403",
  ],
  Medium: [
    "restored-price", "joint-work", "return-trip", "ticket-draw", "seat-order",
    "order-count", "number-remainders", "combine-group-means", "funnel-campus-gap",
    "meridian-passage-inference", "train-passes-platform", "successive-percentage-change",
    "compound-interest", "deadline-time-zone", "sql-null", "sql-join", "deadlock",
    "git-merge", "bst-inorder-traversal", "http-etag-revalidation", "dirty-read",
  ],
  Hard: [
    "funnel-pooled-rate", "meridian-passage-assumption", "mixed-salt-concentration",
    "trace-lru-eviction", "db-index-tradeoff", "non-repeatable-read", "lost-update",
  ],
};

type Concept = [string, string, Level, string, string[], number, string];
const concepts: Concept[] = [
  ["index", "Arrays and search", "Easy", "Which zero-based index holds the last element of a nonempty array of length n?", ["n", "n − 1", "1", "n + 1"], 1, "The first position is 0, so n positions end at n − 1."],
  ["lower", "Arrays and search", "Medium", "Find the first index with value at least 6 in [1, 4, 4, 7, 9] using zero-based indexing.", ["1", "2", "3", "4"], 2, "Index 2 is below the target. Index 3 holds 7, the first qualifying value."],
  ["subarray", "Arrays and search", "Hard", "How many nonempty contiguous subarrays of [1, −1, 1, −1] sum to zero?", ["2", "3", "5", "4"], 3, "The three adjacent pairs and the whole array sum to zero. Equivalently the prefix values 0, 1, 0, 1, 0 give three pairs of zeros and one pair of ones."],
  ["fifo", "Stacks and queues", "Easy", "Enqueue 8, 3 and 6 into an empty FIFO queue. Which value leaves first?", ["8", "3", "6", "The smallest value"], 0, "A FIFO queue removes the earliest arrival, which is 8."],
  ["trace", "Stacks and queues", "Medium", "Push 5, push 2, pop, push 9, pop. What remains on top of the stack?", ["9", "2", "5", "Nothing"], 2, "The two pops remove 2 and 9 in that order. The original 5 remains."],
  ["amortized", "Stacks and queues", "Hard", "A queue pushes into stack A. Only when stack B is empty does it transfer all of A to B before removing an item. What are the worst single dequeue and amortized dequeue costs for n items, starting with an empty queue and counting all operations?", ["O(1) and O(1)", "O(n) and O(1)", "O(n) and O(n)", "O(log n) and O(1)"], 1, "One transfer can move n items. Each item crosses stacks only once, so total work is linear over the sequence."],
  ["leaf", "Trees and graphs", "Easy", "Which node is a leaf in a rooted tree?", ["Any node with one parent", "Only the root", "Any node with two children", "A node without children"], 3, "A leaf has no children. A single-node tree has a root that is also a leaf."],
  ["bfs", "Trees and graphs", "Medium", "An undirected graph has edges AB, AC, BD, CD and DE. How many vertices are exactly two edges from A by shortest path?", ["1", "2", "3", "4"], 0, "B and C are one edge away, D is two away via either route, and E is three away. Count D once."],
  ["topo", "Trees and graphs", "Hard", "In a directed acyclic graph, A and B must both precede C, while D is independent. How many topological orders exist?", ["4", "6", "8", "12"], 2, "A and B can swap before C, giving two orders. Insert D into any of four positions, giving eight."],
  ["linear", "Algorithm analysis", "Easy", "A loop visits every element of an n-element array once and performs one addition per visit. What is its tight time bound?", ["Θ(log n)", "Θ(n)", "Θ(n²)", "Θ(1)"], 1, "There are n constant-cost additions."],
  ["doubling", "Algorithm analysis", "Medium", "Start with i = 1. While i < 50, double i. How often does the loop body run?", ["5", "7", "25", "6"], 3, "The successive results are 2, 4, 8, 16, 32 and 64. The sixth update stops the loop."],
  ["recurrence", "Algorithm analysis", "Hard", "For powers of two, T(n) = 2T(n/2) + n with T(1) = 1. What is T(8)?", ["32", "24", "16", "64"], 0, "T(2) = 4, T(4) = 12 and T(8) = 2 × 12 + 8 = 32."],
];

export const pool: Item[] = [
  ...quizzes.map(q => ({ ...q, level: levels.find(level => estimates[level].includes(q.id)) })),
  ...concepts.map(([id, topic, level, prompt, options, answer, explanation]) =>
    ({ id: "concept:" + id, track: "DSA", topic, level, prompt, options, answer, explanation })),
];
export const byId = new Map(pool.map(q => [q.id, q]));
export const topicOf = (q: Item) => q.track + " · " + q.topic;
