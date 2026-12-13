# Frontend performance baseline

Measured production-build baseline for three representative routes, as requested in
[issue #57](https://github.com/ali0786mehdi/OpenFlow/issues/57). This document records the
measurement setup, the commands, the results and the largest measured bottlenecks. It does not
change application behaviour and adds no runtime dependency.

- Routes: `/dashboard` (practice library), `/mock` (timed mock), `/practice/pair-budget`
  (the first coding drill linked from the README).
- Method: a local production build (`next build` + `next start`), a fresh browser context and a
  cold HTTP cache for every run, three runs per route, median reported.
- Tooling: `scripts/perf-baseline.mjs` (Chromium through the existing `@playwright/test`
  devDependency) plus an optional Lighthouse cross-check. Both are local and free.

> These are single-machine lab numbers. They show where bytes and main-thread time go. They are
> not real-user data and do not describe production network conditions or field devices.

## Environment

| Item | Value |
| --- | --- |
| Date measured | 2026-12-12 |
| Operating system | Windows 11 (10.0.26200) |
| CPU | Intel Core i7-10610U, 4 cores / 8 threads, 1.80 GHz |
| Memory | 15.7 GB |
| Node.js | v26.12.1 |
| npm | 11.20.0 |
| Browser | Playwright Chromium 1228 (Chrome 158 headless) |
| Lighthouse | 12.8.2 (mobile form factor, its default 4× CPU and Slow 4G throttling) |
| Viewport | 1280 × 800, device scale factor 1 (script); Lighthouse uses its own 412 × 823 mobile preset |
| Cache | Disabled per run: fresh browser context plus CDP `Network.setCacheDisabled` |
| Server | Local build served by `next start` on `http://127.0.0.1:3100`, guest mode, no Supabase variables |

Note: the README asks for Node.js 22 and this machine runs Node.js 26.12.1. The build, typecheck
and content tests pass on 26.12.1, but the numbers below were taken on that version. Re-run the
commands on Node.js 22 before comparing them with CI.

## Commands

From a clean clone, with Node.js and Python 3 installed:

```sh
npm ci
npx playwright install chromium
npm run build
npm run start -- --hostname 127.0.0.1 --port 3100
```

Then, in a second shell:

```sh
# Script measurements: median of three runs per route, cold cache.
npm run perf:baseline -- --base=http://127.0.0.1:3100 --runs=3 \
  --out=docs/performance/baseline-desktop.json

# Same routes with Lighthouse-shaped throttling (4x CPU, 1.6 Mbps down, 150 ms RTT).
npm run perf:baseline -- --base=http://127.0.0.1:3100 --runs=3 --throttle \
  --out=docs/performance/baseline-mobile-throttled.json
```

Optional Lighthouse cross-check (no repository dependency; `npx` downloads it into its cache):

```sh
CHROME="$(node -e "import('@playwright/test').then(m => console.log(m.chromium.executablePath()))")"
for route in dashboard mock practice/pair-budget; do
  for run in 1 2 3; do
    npx --yes lighthouse@12 "http://127.0.0.1:3100/$route" --quiet \
      --only-categories=performance --output=json \
      --output-path="/tmp/lh/$(echo "$route" | tr '/' '_')-$run.json" \
      --chrome-path="$CHROME" --chrome-flags="--headless=new --no-sandbox"
  done
done
```

`scripts/perf-baseline.mjs` options: `--base` (URL), `--routes` (comma separated),
`--runs` (default 3), `--throttle` (Lighthouse-like mobile emulation), `--out` (JSON path).
It prints a Markdown table and the five largest script chunks per route.

What the script records per run: request count, total transferred bytes, transferred JavaScript
bytes (CDP `Network.loadingFinished` `encodedDataLength`, so compressed size plus framing),
LCP and CLS (PerformanceObserver, page not scrolled or clicked), FCP and TTFB. Lighthouse records
its own lab LCP/CLS, total byte weight and the same throttling profile it uses for its score.
Raw values for every run are in the JSON files under `docs/performance/`.

## Results

### Script, desktop, 1280 × 800, cache disabled, median of 3 runs

| Route | JS transferred (KiB) | Requests | LCP (ms) | LCP range (ms) | CLS | FCP (ms) | TTFB (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `/dashboard` | 197.1 | 30 | 216 | 204–508 | 0.0012 | 216 | 37.7 |
| `/mock` | 191.5 | 20 | 104 | 100–108 | 0 | 104 | 10.9 |
| `/practice/pair-budget` | 194.0 | 23 | 188 | 184–192 | 0 | 188 | 9.7 |

JavaScript transfer is byte-identical in every run (201,812 B, 196,146 B and 198,667 B for the
three routes) because it depends on the build output only, so no byte range is reported.

### Script, Lighthouse-like throttling, median of 3 runs

| Route | JS transferred (KiB) | Requests | LCP (ms) | LCP range (ms) | CLS | FCP (ms) | TTFB (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `/dashboard` | 197.1 | 30 | 988 | 956–992 | 0.0012 | 988 | 24.5 |
| `/mock` | 191.5 | 20 | 620 | 584–636 | 0 | 620 | 8.9 |
| `/practice/pair-budget` | 194.0 | 23 | 1008 | 664–1052 | 0 | 1008 | 9.3 |

### Lighthouse 12.8.2, mobile preset, median of 3 runs

| Route | LCP (ms) | CLS | FCP (ms) | Total transferred (KiB) | Requests | Performance score |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `/dashboard` | 2349 | 0.0000 | 860 | 232.3 | 30 | 0.85 |
| `/mock` | 2796 | 0.0000 | 774 | 206.6 | 21 | 0.84 |
| `/practice/pair-budget` | 1845 | 0.0000 | 795 | 214.1 | 24 | 0.82 |

The two tools differ on purpose: Lighthouse applies its own mobile preset, simulated throttling
and a 412 × 823 viewport, while the script reports unthrottled and self-throttled desktop runs.
Compare Lighthouse values with Lighthouse values, and script values with script values. Total
transferred size differs by about 35 KiB between the tools because Lighthouse also counts
resources the script does not attribute to the page (for example the favicon and its own
service-worker-free cache check ordering).

### Build output

`npm run build` on this checkout, 2026-12-12:

```text
✓ Compiled successfully in 28.0s
✓ Generating static pages (57/57)

Route (app)                                 Size  First Load JS
┌ ○ /                                      165 B         106 kB
├ ○ /_not-found                            127 B         103 kB
├ ○ /account                             1.53 kB         174 kB
├ ƒ /api/health                            127 B         103 kB
├ ƒ /dashboard                           2.75 kB         186 kB
├ ○ /mock                                1.89 kB         185 kB
├ ● /practice/[id]                       2.12 kB         186 kB
├ ○ /study                               2.73 kB         186 kB
├ ○ /tracks                                164 B         106 kB
└ ● /tracks/[slug]                         165 B         106 kB
+ First Load JS shared by all             103 kB
  ├ chunks/255-73938ce8a8eac1ad.js       46.6 kB
  ├ chunks/4bd1b696-c023c6e3521b1417.js  54.2 kB
  └ other shared chunks (total)          1.99 kB
```

`First Load JS` is uncompressed; the transferred sizes above are compressed.

## Largest measured bottlenecks

1. **Shared first-load JavaScript dominates every route.** 103 kB of the 185–186 kB first load is
   shared by all routes. `chunks/255` (46.6 kB uncompressed) is the largest single bootup cost:
   749 ms total main-thread time per Lighthouse's bootup audit, 670 ms of it scripting.
   `chunks/943` transfers 51.1 KiB and 48 KiB of it is unused on all three routes.
2. **Nothing is render-blocking to a meaningful degree.** One 2.3 kB stylesheet, estimated
   171 ms of blocking time under Lighthouse throttling. HTML is 4.9–5.0 kB transferred.
3. **LCP is text, not media.** The LCP element on all three routes is body copy (`<p>` / `<h1>`),
   so LCP follows FCP and then main-thread work. On throttled mobile, LCP is FCP plus roughly
   0.8–2.0 s. CLS is effectively zero (0 to 0.0012), so layout stability is not a current risk.
4. **The dashboard fetches 11 route prefetches on load.** `/dashboard` makes 30 requests against
   20 on `/mock`. The extra requests are `?_rsc=` fetches for `/`, `/tracks`, `/mock`, `/study`
   and seven practice links, about 25 kB in total. That is the measured traffic that issue #56
   targets; this baseline is the number to compare against after that change.
5. **Server response is not a factor locally.** TTFB is 9–38 ms and the root document takes about
   30 ms to render, so the local baseline measures client work and transfer, not server speed.

These are observations from the tables above, not recommendations. Optimisation work belongs in
separate issues (#55, #56) with their own before/after runs of the same commands.

## Lab metrics versus real-user data

Everything here is a lab measurement on one machine, from an empty cache and a local server with
no network latency, no CDN, no TLS handshake and no third-party tags. Real learners arrive with
warm or partial caches, variable hardware, mobile networks and, on deployments with accounts
enabled, Supabase requests. Lab LCP of 0.6–1.0 s locally therefore says little about field LCP.
No real-user monitoring (RUM), CrUX or Vercel analytics data is used or included in this document.
Treat these numbers as a fixed reference point for repeated runs of the same commands, not as a
promise about user experience.

## Known blocker on `main`

At the time of measurement, `main` does not build. Two content banks are not valid JSON at HEAD
because of merge commits:

- `content/dsa.json` — `9747add` (`Merge branch 'main' into add-duplicate-within-k-drill`) breaks
  the file at line 778. `python -m unittest discover -s tests` fails with
  `Expecting ',' delimiter: line 778 column 5`.
- `content/aptitude.json` — `375c22b` (`Merge branch 'main' into add-train-platform-question`)
  breaks the file at line 256.

`npm run build` fails on the same parse errors, so no baseline can be taken from an unmodified
`main`. The numbers above were measured with the last valid revisions of those two files restored
locally (`git show e3189b1:content/dsa.json`, `git show f8a7bcd:content/aptitude.json`); those
restorations are **not** part of this change. Content only affects the exercise list, not the
route architecture, so the byte and timing picture is expected to hold after the repair lands,
but the numbers must be re-measured once `main` builds again.
