type Item = [prompt: string, options: [string, string, string, string], answer: 0 | 1 | 2 | 3, explanation: string];
export type Guide = {
  slug: string;
  name: string;
  focus: string;
  scope: string;
  source: string;
  url: string;
  exercises: string[];
  questions: Item[];
  interview: string;
  checklist: string[];
};

// Keep programme facts separate from OpenFlow's own exercises and timings.
// Bump the round storage version if questions or their order change.
export const guides: Guide[] = [
  {
    slug: "tcs", name: "TCS", focus: "Numerical reasoning and coding",
    scope: "The All India NQT notice for graduates of 2024–26 describes Foundation and Advanced sections. The Advanced section includes coding and is required for Digital or Prime consideration. Check your own batch notice before applying.",
    source: "TCS All India NQT notice",
    url: "https://www.tcs.com/careers/india/tcs-all-india-nqt-hiring",
    exercises: ["successive-percentage-change", "joint-work", "seat-order", "meridian-passage-inference", "move-zeros-to-end", "prefix-sum-range-queries"],
    questions: [
      ["A factory packs 480 boxes per shift. Output rises by 25% and then falls by 20%. How many boxes does it now pack?", ["456", "480", "504", "600"], 1, "480 × 1.25 = 600. The reduction is 20% of 600, so 480 remain."],
      ["A job takes one scanner 12 minutes and another 24 minutes. How long together at constant rates?", ["6 minutes", "9 minutes", "18 minutes", "8 minutes"], 3, "Each minute they complete 1/12 + 1/24 = 1/8 of the job."],
      ["Every shortlisted applicant took a test. Some interns are shortlisted. Which conclusion is certain?", ["Some interns took a test", "Every intern took a test", "All applicants are interns", "No intern took a test"], 0, "The shortlisted interns belong to the group that took the test."],
      ["Starting with total = 0, add each value in [4, 1, 4, 2] only on its first appearance. What is total?", ["5", "6", "7", "11"], 2, "The second 4 is skipped. The distinct values sum to 4 + 1 + 2."],
    ],
    interview: "How would you answer 100,000 range-sum queries on a fixed array?",
    checklist: ["Define the prefix array and show a boundary case.", "Compare preprocessing time, query time and memory.", "Explain what changes if the array is updated."],
  },
  {
    slug: "infosys", name: "Infosys", focus: "Algorithms and edge cases",
    scope: "HackWithInfy 2026 is an Infosys coding competition. This guide focuses on algorithm practice for that programme. Other Infosys recruitment routes can use different assessments.",
    source: "Infosys HackWithInfy",
    url: "https://www.infosys.com/careers/hackwithinfy.html",
    exercises: ["pair-budget", "first-slot", "peak-window", "team-hops", "course-prerequisite-cycle", "minimum-batch-merge-cost"],
    questions: [
      ["For [2, −1, 5, 3, 0], what is the maximum sum of three consecutive elements?", ["6", "7", "8", "10"], 2, "The three windows sum to 6, 7 and 8. The last window is largest."],
      ["A sorted array is [1, 3, 3, 3, 8]. Which zero-based index is the first position with value at least 3?", ["1", "2", "3", "4"], 0, "Index 0 contains 1. Index 1 is the first match and is the lower bound."],
      ["Directed edges are A→B, A→C, B→D, C→E and E→D. What is the minimum number of edges from A to D?", ["1", "3", "4", "2"], 3, "A→B→D has two edges. The route through C uses three."],
      ["Merging two files costs their combined size. What is the lowest total merge cost for sizes 2, 3 and 8?", ["13", "18", "21", "23"], 1, "Merge 2 and 3 for 5, then 5 and 8 for 13. The total is 18."],
    ],
    interview: "A course planner must reject cyclic prerequisites. Explain how you would implement and test it.",
    checklist: ["Define vertices and edge direction.", "Trace a cycle and a disconnected example.", "State the time and auxiliary space bounds."],
  },
  {
    slug: "accenture", name: "Accenture", focus: "Applied logic and debugging",
    scope: "Accenture describes technical assessments involving problem solving, logical reasoning and practical technical skills. The work depends on the role and experience level.",
    source: "Accenture recruitment FAQ",
    url: "https://www.accenture.com/in-en/careers/explore-careers/area-of-interest/journey-to-accenture",
    exercises: ["inference", "first-unique-character", "review-brackets", "sql-join", "http-401-vs-403", "git-merge"],
    questions: [
      ["A build runs only when tests pass and a reviewer approves. Tests passed but approval is pending. What follows?", ["It must run", "It cannot run yet", "It already failed", "The tests must run again"], 1, "Approval is a necessary condition and has not been met."],
      ["A service groups retries by request ID. IDs arrive as [7, 2, 7, 5, 2]. How many distinct requests were received?", ["2", "4", "5", "3"], 3, "The unique IDs are 7, 2 and 5. A set retains each once."],
      ["A customers table has two rows. The first customer has two matching orders, the second has none. How many rows does a LEFT JOIN from customers to orders return before aggregation?", ["3", "2", "1", "4"], 0, "Two rows match the first customer, and one row preserves the second customer with NULL order fields."],
      ["An authenticated user lacks the role required to view a report. Which HTTP status most directly expresses this refusal?", ["200", "401", "403", "500"], 2, "403 Forbidden signals refusal despite the supplied credentials. A missing or invalid credential generally calls for 401."],
    ],
    interview: "A client sees duplicate orders after a network timeout. How would you investigate and prevent repeats?",
    checklist: ["Trace one request across client and server logs.", "Explain how a stable request ID can prevent duplicate work.", "Design a test for two simultaneous retries."],
  },
  {
    slug: "capgemini", name: "Capgemini", focus: "Code tracing and project interviews",
    scope: "Capgemini India explains that interview rounds and assessment types vary with the role and experience level. Use your job description to choose which project examples to prepare.",
    source: "Capgemini India interview guidance",
    url: "https://www.capgemini.com/in-en/careers/join-capgemini/interview-tips/",
    exercises: ["average-score", "order-count", "recursive-digit-sum", "oop-dispatch", "tcp-stream", "db-atomicity"],
    questions: [
      ["Set x = 2. Repeat x = 2 × x − 1 three times. What is x?", ["5", "7", "9", "15"], 2, "The successive values are 3, 5 and 9."],
      ["A Java variable of type Shape holds a Circle. Both define the same overridden public instance method area(). Which implementation runs?", ["Circle", "Shape", "Both automatically", "Neither"], 0, "Runtime dispatch selects the override belonging to the actual Circle object."],
      ["A transfer subtracts money from one account but fails before adding it to another. Which transaction property requires rolling back the partial change?", ["Durability", "Availability", "Isolation", "Atomicity"], 3, "Atomicity treats both changes as one indivisible unit."],
      ["Five requests average 140 ms. Four took 100, 120, 130 and 150 ms. How long did the fifth take?", ["160 ms", "200 ms", "220 ms", "180 ms"], 1, "The total is 700 ms. The first four account for 500 ms, leaving 200 ms."],
    ],
    interview: "Describe a bug you personally fixed and explain the impact to a nontechnical teammate.",
    checklist: ["State the user-visible problem.", "Separate your contribution from the team's work.", "Show the regression test or measurement that verified the fix."],
  },
];
