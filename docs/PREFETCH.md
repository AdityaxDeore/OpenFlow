# Practice-library prefetch audit

Measurement for [issue #56](https://github.com/ali0786mehdi/OpenFlow/issues/56): does the automatic
Next.js prefetch on the practice-library links cost more traffic than it saves, especially on a
phone-sized screen? The answer, on this build: yes, and the list links now opt out of prefetch.

## What was measured

The library renders one `Link` per matching exercise, so `/dashboard` grows as the bank grows. With
no filters, every one of the 45 exercises is a link on the page. Next.js prefetches a link when it
enters the viewport, which means scrolling the practice library asks the server for every exercise
payload in the list.

Tool: `scripts/prefetch-audit.mjs` (`npm run audit:prefetch`). It loads a route in Chromium through
the existing `@playwright/test` dependency, uses a fresh browser context and `Network.setCacheDisabled`
for every run, waits for the network to settle and then counts:

- all requests, and requests whose URL carries Next.js's `_rsc` query parameter (the payload a
  prefetch fetches);
- transferred bytes for those prefetches, for JavaScript, and for the page in total.

Optional `--scroll` walks the page to the end first, so links below the fold enter the viewport.
The reported value is the median of three runs.

## Conditions

| Item | Value |
| --- | --- |
| Date | 2026-12-12 |
| Build | local production build, `next build` + `next start` on `http://127.0.0.1:3100` |
| Node.js | v26.12.1 |
| Browser | Playwright Chromium 1228 (Chrome 158, headless) |
| Cache | fresh context and disabled HTTP cache for every run |
| Mode | guest, no Supabase variables |
| Viewports | 1280 × 800 (desktop), 768 × 1024 (tablet), 390 × 844 (phone) |
| Scenarios | `/dashboard` with no filters, at the top of the list, and scrolled to the end |

## Results

Before: every exercise link prefetched when it entered the viewport.

| Scenario | Requests | Prefetches | Prefetched bytes | Total transferred | JS transferred |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1280 × 800, top of list | 30 | 12 | 28,428 B | 237,588 B | 201,812 B |
| 768 × 1024, top of list | 34 | 16 | 38,440 B | 247,600 B | 201,812 B |
| 390 × 844, top of list | 29 | 11 | 26,080 B | 235,240 B | 201,812 B |
| 1280 × 800, scrolled | 67 | 49 | 112,824 B | 321,984 B | 201,812 B |
| 390 × 844, scrolled | 67 | 49 | 112,824 B | 321,984 B | 201,812 B |

After: the exercise-list links use `prefetch={false}`. The four remaining prefetches are the
header navigation links (`/`, `/tracks`, `/mock`, `/study`) from `app/layout.tsx`, which the library
does not render and which this change does not touch.

| Scenario | Requests | Prefetches | Prefetched bytes | Total transferred | JS transferred |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1280 × 800, top of list | 21 | 4 | 9,254 B | 215,898 B | 199,302 B |
| 768 × 1024, top of list | 21 | 4 | 9,254 B | 215,898 B | 199,302 B |
| 390 × 844, top of list | 21 | 4 | 9,254 B | 215,898 B | 199,302 B |
| 1280 × 800, scrolled | 21 | 4 | 9,254 B | 215,898 B | 199,302 B |
| 390 × 844, scrolled | 21 | 4 | 9,254 B | 215,898 B | 199,302 B |

Changes at the phone viewport (390 × 844): 8 fewer requests, 16,826 B (16.4 KiB) less prefetched
traffic and 19,342 B less total transfer with the list untouched. After scrolling: 46 fewer
requests and 103,570 B (101 KiB) less prefetched traffic. The small drop in JavaScript transfer
(201,812 → 199,302 B) comes from the rebuild, not from the change.

## Limitations

- One machine, one local server, no network latency or CDN. Absolute bytes will differ on
  Vercel, but the request count and the ratio between the rows are the point.
- The audit only counts what one page load and one scroll trigger. A learner who scrolls slowly
  through a filtered list of 45 exercises triggers the same set of prefetches with the old code.
- The numbers cover guest mode. Signed-in learners get the same list plus up to three extra
  "next exercise" links in the personal progress block, which still prefetch; that block has at
  most three links per track and was left alone.
- Prefetch is a speed trade-off, not only a cost: with it, a click on an already-prefetched link
  paints the next page without a server round trip. Removing it makes the first click on each
  exercise wait for the payload. On a local server that wait is invisible; on a phone it is one
  request, which the tables above already counted as traffic the learner was paying for in
  advance, whether or not they clicked.

## Reproduce

```sh
npm ci
npx playwright install chromium
npm run build
npm run start -- --hostname 127.0.0.1 --port 3100
```

In a second shell:

```sh
npm run audit:prefetch -- --base=http://127.0.0.1:3100 --viewport=390x844 --runs=3
npm run audit:prefetch -- --base=http://127.0.0.1:3100 --viewport=390x844 --runs=3 --scroll
```

Raw per-run data for every row above is in `docs/prefetch/` (`before-*.json`, `after-*.json`).

## What changed in the code

`app/dashboard/library.tsx`: the exercise `Link` in the list carries `prefetch={false}`. It stays a
normal Next.js `Link`, so click, keyboard Enter, right-click, middle-click and shared links behave
as before. Filters, the URL mirroring in `commitFilters`, guest progress and the account progress
path are untouched; `tests/browser/practice-filters.spec.ts` and
`tests/browser/library-navigation.spec.ts` cover them, including a click and a keyboard
activation of a library link.
