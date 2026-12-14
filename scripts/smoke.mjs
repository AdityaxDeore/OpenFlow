// Node 22. Run against a local production build or a deployed URL.
const base = process.argv[2] ?? "http://localhost:3000";
const origin = new URL(base);
if (!["http:", "https:"].includes(origin.protocol)) throw new Error("Use an HTTP(S) base URL");
for (const [path, status] of [["/", 200], ["/dashboard", 200], ["/mock", 200], ["/study", 200], ["/api/health", 200], ["/openflow-smoke-missing-page", 404]]) {
  const response = await fetch(new URL(path, origin), { redirect: "manual", signal: AbortSignal.timeout(15000) });
  if (response.status !== status) throw new Error(path + ": expected " + status + ", got " + response.status);
  if (path === "/api/health") {
    const body = await response.json();
    if (body.status !== "ok" || body.service !== "openflow") throw new Error("Unexpected health response");
  } else if (!(response.headers.get("content-type") ?? "").includes("text/html")) {
    throw new Error(path + ": expected HTML");
  }
  console.log(path + " OK (" + status + ")");
}
