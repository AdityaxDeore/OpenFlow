// Node 22. Count the route prefetches the practice library triggers on a running
// production build, so a before/after comparison uses the same conditions.
//
//   npm run build
//   npm run start -- --hostname 127.0.0.1 --port 3100
//   npm run audit:prefetch -- --base=http://127.0.0.1:3100 --viewport=1280x800
//   npm run audit:prefetch -- --base=http://127.0.0.1:3100 --viewport=390x844
//
// Counts requests whose URL carries Next.js's `_rsc` query parameter (the
// payload it fetches for a prefetch), plus all requests, JavaScript bytes and
// total transferred bytes. Every run uses a new browser context and a disabled
// HTTP cache.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const defaults = { base: "http://127.0.0.1:3000", route: "/dashboard", viewport: "1280x800", runs: 3, out: "", scroll: false };

function readArgs(argv) {
  const options = { ...defaults };
  for (const arg of argv) {
    const [name, value = ""] = arg.replace(/^--/, "").split("=");
    if (name === "base") options.base = value;
    else if (name === "route") options.route = value;
    else if (name === "viewport") options.viewport = value;
    else if (name === "runs") options.runs = Number(value);
    else if (name === "out") options.out = value;
    else if (name === "scroll") options.scroll = value !== "off";
    else throw new Error("Unknown option: " + arg);
  }
  if (!/^\d+x\d+$/.test(options.viewport)) throw new Error("--viewport must look like 1280x800");
  if (!/^https?:\/\//.test(options.base)) throw new Error("--base must be an http(s) URL");
  if (!Number.isInteger(options.runs) || options.runs < 1) throw new Error("--runs must be a positive integer");
  return options;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

async function measureOnce(browser, url, viewport, scroll) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });

  const resources = new Map();
  client.on("Network.responseReceived", ({ requestId, type, response }) => {
    resources.set(requestId, { url: response.url, type, mimeType: response.mimeType, bytes: 0 });
  });
  client.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    const resource = resources.get(requestId);
    if (resource) resource.bytes = encodedDataLength;
  });

  await page.goto(url, { waitUntil: "load", timeout: 45000 });
  // The links enter the viewport after hydration; give that a clear window.
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(2000);
  if (scroll) {
    // Walk the list to the end so links lower down enter the viewport too.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      window.scrollTo(0, document.body.scrollHeight);
    });
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1500);
  }

  await context.close();

  const list = [...resources.values()];
  const prefetches = list.filter((item) => item.url.includes("_rsc="));
  const scripts = list.filter((item) => item.type === "Script" || /javascript|ecmascript/.test(item.mimeType ?? ""));
  const sum = (items) => items.reduce((total, item) => total + item.bytes, 0);

  return {
    requests: list.length,
    prefetchRequests: prefetches.length,
    prefetchBytes: sum(prefetches),
    jsRequests: scripts.length,
    jsBytes: sum(scripts),
    transferredBytes: sum(list),
    prefetchPaths: prefetches.map((item) => new URL(item.url).pathname),
  };
}

async function main() {
  const options = readArgs(process.argv.slice(2));
  const [width, height] = options.viewport.split("x").map(Number);
  const url = new URL(options.route, options.base).toString();

  console.log("URL: " + url + ", viewport: " + options.viewport + ", runs: " + options.runs + ", cache: disabled" + (options.scroll ? ", scrolled to the end of the list" : ""));

  const browser = await chromium.launch({ headless: true });
  const samples = [];
  try {
    for (let index = 0; index < options.runs; index += 1) {
      samples.push(await measureOnce(browser, url, { width, height }, options.scroll));
    }
  } finally {
    await browser.close();
  }

  const summary = {
    route: options.route,
    viewport: options.viewport,
    scroll: options.scroll,
    requests: median(samples.map((sample) => sample.requests)),
    prefetchRequests: median(samples.map((sample) => sample.prefetchRequests)),
    prefetchBytes: Math.round(median(samples.map((sample) => sample.prefetchBytes))),
    jsBytes: Math.round(median(samples.map((sample) => sample.jsBytes))),
    transferredBytes: Math.round(median(samples.map((sample) => sample.transferredBytes))),
  };

  console.log(
    "median: " + summary.requests + " requests, " + summary.prefetchRequests + " prefetches, " +
      summary.prefetchBytes + " B prefetched, " + summary.jsBytes + " B JS, " + summary.transferredBytes + " B total",
  );
  console.log("prefetched paths (first run): " + samples[0].prefetchPaths.join(", "));

  const report = {
    generatedAt: new Date().toISOString(),
    base: options.base,
    node: process.version,
    caching: "fresh browser context and Network.setCacheDisabled per run",
    note: "Lab measurement from one machine and a local production build.",
    summary,
    samples,
  };
  if (options.out) {
    const target = path.resolve(options.out);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, JSON.stringify(report, null, 2) + "\n");
    console.log("Wrote " + target);
  }
}

main().catch((error) => {
  console.error("prefetch-audit failed: " + error.message);
  process.exitCode = 1;
});
