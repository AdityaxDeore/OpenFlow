// Node 22. Measure a running OpenFlow production build in Chromium and print a
// reproducible frontend performance baseline.
//
//   npm run build
//   npm run start -- --hostname 127.0.0.1 --port 3100
//   npm run perf:baseline -- --base=http://127.0.0.1:3100 --out=docs/performance/baseline.json
//
// No new dependencies: @playwright/test is already a devDependency and it
// provides the Chromium build installed by `npx playwright install chromium`.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const DEFAULTS = {
  base: "http://127.0.0.1:3000",
  routes: ["/dashboard", "/mock", "/practice/pair-budget"],
  runs: 3,
  out: "",
  throttle: false,
};

function readArgs(argv) {
  const options = { ...DEFAULTS };
  for (const arg of argv) {
    const [name, value = ""] = arg.replace(/^--/, "").split("=");
    if (name === "base") options.base = value;
    else if (name === "out") options.out = value;
    else if (name === "runs") options.runs = Number(value);
    else if (name === "routes") options.routes = value.split(",").filter(Boolean);
    else if (name === "throttle") options.throttle = value !== "off";
    else if (name === "help") options.help = true;
    else throw new Error("Unknown option: " + arg);
  }
  if (!Number.isInteger(options.runs) || options.runs < 1) throw new Error("--runs must be a positive integer");
  if (!/^https?:\/\//.test(options.base)) throw new Error("--base must be an http(s) URL");
  return options;
}

// Runs inside the page before any site script, so the observers see every entry.
function collectWebVitals() {
  window.__openflowPerf = { lcp: 0, lcpElement: "", cls: 0 };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      window.__openflowPerf.lcp = entry.startTime;
      window.__openflowPerf.lcpElement = entry.element ? entry.element.tagName.toLowerCase() : "";
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) window.__openflowPerf.cls += entry.value;
    }
  }).observe({ type: "layout-shift", buffered: true });
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

async function measureOnce(browser, url, throttle) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    bypassCSP: false,
  });
  const page = await context.newPage();
  await page.addInitScript(collectWebVitals);

  const client = await context.newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (throttle) {
    // Same shape as Lighthouse's mobile preset: 4x CPU slowdown, Slow 4G.
    await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await client.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
  }

  const resources = new Map();
  client.on("Network.responseReceived", ({ requestId, type, response }) => {
    resources.set(requestId, { url: response.url, type, status: response.status, mimeType: response.mimeType });
  });
  client.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    const resource = resources.get(requestId);
    if (resource) resource.transferredBytes = encodedDataLength;
  });

  let response;
  try {
    response = await page.goto(url, { waitUntil: "load", timeout: 45000 });
  } catch (error) {
    await context.close();
    throw new Error(url + ": navigation failed (" + error.message + ")");
  }
  // Let client-side chunks, hydration and the LCP candidate settle.
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1000);

  const vitals = await page.evaluate(() => window.__openflowPerf);
  const navigation = await page.evaluate(() => {
    const entry = performance.getEntriesByType("navigation")[0];
    return entry ? { ttfb: entry.responseStart, fcp: 0 } : null;
  });
  const fcp = await page.evaluate(() => {
    const entry = performance.getEntriesByType("paint").find((item) => item.name === "first-contentful-paint");
    return entry ? entry.startTime : 0;
  });

  await context.close();

  const list = [...resources.values()];
  const isScript = (item) => item.type === "Script" || /javascript|ecmascript/.test(item.mimeType ?? "");
  const js = list.filter(isScript);

  return {
    status: response ? response.status() : 0,
    requests: list.length,
    transferredBytes: list.reduce((total, item) => total + (item.transferredBytes ?? 0), 0),
    jsRequests: js.length,
    jsBytes: js.reduce((total, item) => total + (item.transferredBytes ?? 0), 0),
    largestScripts: js
      .map((item) => ({ url: item.url.replace(/^https?:\/\/[^/]+/, ""), bytes: item.transferredBytes ?? 0 }))
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 5),
    lcp: vitals.lcp,
    lcpElement: vitals.lcpElement,
    cls: vitals.cls,
    fcp,
    ttfb: navigation ? navigation.ttfb : 0,
  };
}

async function measureRoute(browser, base, route, runs, throttle) {
  const url = new URL(route, base).toString();
  const samples = [];
  for (let index = 0; index < runs; index += 1) {
    samples.push(await measureOnce(browser, url, throttle));
  }
  const pick = (key) => samples.map((sample) => sample[key]);
  const summary = {
    route,
    url,
    runs,
    status: samples[0].status,
    median: {
      requests: median(pick("requests")),
      transferredBytes: Math.round(median(pick("transferredBytes"))),
      jsRequests: median(pick("jsRequests")),
      jsBytes: Math.round(median(pick("jsBytes"))),
      lcp: round(median(pick("lcp"))),
      cls: round(median(pick("cls")), 4),
      fcp: round(median(pick("fcp"))),
      ttfb: round(median(pick("ttfb"))),
    },
    ranges: {
      jsBytes: [Math.min(...pick("jsBytes")), Math.max(...pick("jsBytes"))],
      lcp: [round(Math.min(...pick("lcp"))), round(Math.max(...pick("lcp")))],
      cls: [round(Math.min(...pick("cls")), 4), round(Math.max(...pick("cls")), 4)],
    },
    largestScripts: samples[0].largestScripts,
    lcpElement: samples[0].lcpElement,
    samples,
  };
  return summary;
}

function kib(bytes) {
  return (bytes / 1024).toFixed(1);
}

function printTable(results) {
  console.log("");
  console.log("| Route | JS (KiB, median) | Requests (median) | LCP (ms, median) | CLS (median) | FCP (ms) | TTFB (ms) |");
  console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const result of results) {
    const { median } = result;
    console.log(
      "| `" + result.route + "` | " + kib(median.jsBytes) + " | " + median.requests + " | " + median.lcp +
        " | " + median.cls + " | " + median.fcp + " | " + median.ttfb + " |",
    );
  }
  console.log("");
  for (const result of results) {
    console.log(result.route + " largest scripts:");
    for (const script of result.largestScripts) {
      console.log("  " + kib(script.bytes).padStart(8) + " KiB  " + script.url);
    }
  }
  console.log("");
}

async function main() {
  const options = readArgs(process.argv.slice(2));
  if (options.help) {
    console.log("Usage: node scripts/perf-baseline.mjs [--base=URL] [--routes=/a,/b] [--runs=3] [--throttle] [--out=file.json]");
    return;
  }

  console.log("Base URL: " + options.base);
  console.log("Routes: " + options.routes.join(", "));
  console.log("Runs per route: " + options.runs + (options.throttle ? " (throttled: 4x CPU, Slow 4G)" : " (unthrottled desktop)"));

  const browser = await chromium.launch({ headless: true });
  const results = [];
  try {
    for (const route of options.routes) {
      process.stdout.write("Measuring " + route + " ... ");
      const result = await measureRoute(browser, options.base, route, options.runs, options.throttle);
      results.push(result);
      console.log(
        "done (" + kib(result.median.jsBytes) + " KiB JS, " + result.median.requests + " requests, LCP " +
          result.median.lcp + " ms, CLS " + result.median.cls + ")",
      );
    }
  } finally {
    await browser.close();
  }

  const report = {
    generatedAt: new Date().toISOString(),
    base: options.base,
    node: process.version,
    throttle: options.throttle
      ? { cpuSlowdown: 4, network: "1.6 Mbps down / 750 kbps up / 150 ms RTT" }
      : { cpuSlowdown: 1, network: "unthrottled" },
    viewport: { width: 1280, height: 800, deviceScaleFactor: 1 },
    cache: "disabled through CDP Network.setCacheDisabled, fresh browser context per run",
    note: "Lab measurements from one machine; not real-user data.",
    results,
  };

  printTable(results);

  if (options.out) {
    const target = path.resolve(options.out);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, JSON.stringify(report, null, 2) + "\n");
    console.log("Wrote " + target);
  }
}

main().catch((error) => {
  console.error("perf-baseline failed: " + error.message);
  process.exitCode = 1;
});
