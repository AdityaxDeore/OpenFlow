# Modernization coordination

Historical snapshot: 2026-12-12 IST. This is a path-overlap audit, not approval of contributor implementations or CI.

## Exercise files

The three legacy array files have moved to `content/dsa/`, `content/aptitude/` and `content/cs-fundamentals/`. See [the contributor guide](../CONTRIBUTING.md#add-or-port-a-question) for existing branches. The first migration comparison requires exact equality with all three base arrays. Subsequent PRs check retained IDs per track. The table below records the earlier layout.

## Active contributor PRs at audit time

| Area | PRs | Files at risk | Decision |
| --- | --- | --- | --- |
| DSA | #37, #41, #78, #79 | content/dsa.json, README.md | Keep bank and README count contract intact; review/reconcile counts against latest main before each merge. |
| Aptitude | #39, #42, #74, #80 | content/aptitude.json, README.md | Same; defer per-topic migration until coordinated. |
| CS | #38, #75, #76, #77 | content/cs.json, README.md | Same; #77 also changes next-env.d.ts, review separately. |
| Mock | #44, #86 | app/mock/page.tsx | Overlapping feature changes; coordinate sequencing and re-test timer/retry behavior. #86 also changes next-env.d.ts. |
| Practice | #40 | app/dashboard/library.tsx | Defer moving library until contributor work is integrated or coordinated. |

15 contributor PRs inspected by changed-file list. No branch, assignment, label or contributor PR modified by this audit. Review generated next-env.d.ts changes for necessity; do not silently discard contributor work.

## Existing issue coordination

- #82, #83, #84: learning-card, topic-card and track-header styling; keep their current component and route paths stable. Coordinate #83/#84 because they share a page.
- Existing catalog indexing, auth rejection handling, prefetch, performance baseline, RLS and persisted-answer validation issues retain ownership and scope. Do not duplicate those tasks.

## Migration protocol

1. Re-fetch main, open PRs and issue assignments immediately before any refactor; this snapshot becomes stale.
2. Document exact paths and interfaces affected; coordinate with assigned contributors before moving files. Do not reassign or close their work as part of migration.
3. Land small PRs with unchanged behavior and passing required checks. Verify live track counts after content changes; do not weaken validation.
4. For content migration, compare canonical records by ID and order before/after, validate all reference cases and check generated output determinism. Update tests, docs and import consumers atomically.
5. For application moves, verify all routes, import paths, keyboard navigation, mobile layout, guest progress, mock restoration and account boundaries. Keep storage keys and database contracts stable.
6. Recheck head SHA and current base before merging; verify main CI after merge. Stop if checks fail, are missing, or if contributor conflicts are unresolved.

Rollback: use a reviewed revert PR for the individual migration if regressions appear. Never reset main or rewrite contributor history. No runtime file moves or content migration are authorized within phases 0–1.
