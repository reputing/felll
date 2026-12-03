import { archiveJob, youtConf } from "@/lib/yout";

// NOT a member route: the yout container calls this when a download finishes, carrying the shared key, so the file can be
// copied into that member's library. Wrong or missing key reads as a 404, like the other service-to-service routes here.
export async function POST(req: Request) {
  const c = await youtConf();
  if (!c || req.headers.get("x-yout-key") !== c.key) return Response.json({ error: "not found" }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; user?: string };
  if (!b.id || !b.user || !/^[\w-]{1,32}$/.test(b.id) || b.user.length > 64) return Response.json({ error: "bad request" }, { status: 400 });
  const r = await archiveJob(b.user, b.id);
  return "ok" in r ? Response.json({ ok: true }) : Response.json({ error: r.error }, { status: r.status });
}
