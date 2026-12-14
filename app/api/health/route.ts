export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok", service: "openflow" }, {
    headers: { "Cache-Control": "no-store" },
  });
}
