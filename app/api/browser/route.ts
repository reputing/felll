import { memberOr401 } from "@/lib/auth";
import { bcall, browserConf, cleanCookies, deleteVault, pushCookies, saveVault, vaultMeta } from "@/lib/browser";

// cupcake.gg/browser: the members-only controls for the member's own browser container. The stream itself does not come through
// here (Next cannot hold a WebSocket); worker.ts proxies /browser-stream. Every rejection is `{ error }` with a non-2xx.
//
//   GET                  { state, cookies: what the container holds, vault: what is synced, on }
//   POST ?op=wake        start the container now (no waiting), so the page opens instantly
//   POST ?op=cookies     replace the synced cookies (the extension, or an uploaded cookies.txt, sends a JSON list)
//   POST ?op=stop        shut the container down; the next open is a fresh browser
//   DELETE               forget the synced cookies, here and in the running browser

export async function GET() {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  const c = await browserConf();
  if (!c) return Response.json({ on: false });
  const [r, vault] = await Promise.all([bcall("/ctl/status", me.id), vaultMeta(me.id)]);
  const s = (await r.json().catch(() => ({}))) as { state?: string; cookies?: { held: number; injected: number; failed: number; browser: boolean } | null; error?: string };
  if (!r.ok) return Response.json({ on: true, error: s.error || "the browser didn't answer" }, { status: 502, headers: { "cache-control": "no-store" } });
  // The browser is up but has none of the synced cookies yet (a fresh container): hand them over now, so the page is already signed in.
  if (s.cookies && vault && vault.count > 0 && s.cookies.held === 0) s.cookies.held = await pushCookies(me.id, 0);
  return Response.json({ on: true, state: s.state, cookies: s.cookies ?? null, vault }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  const op = new URL(req.url).searchParams.get("op") || "";

  if (op === "wake") return Response.json(await (await bcall("/ctl/wake", me.id)).json().catch(() => ({})), { headers: { "cache-control": "no-store" } });
  if (op === "stop") { const r = await bcall("/ctl/stop", me.id); return Response.json({ ok: r.ok }, { status: r.ok ? 200 : 502 }); }

  if (op === "cookies") {
    // JSON only: a cross-site form cannot send this content type without a CORS preflight, which this route never answers, so
    // another website cannot swap a member's cookies for its own.
    if (!(req.headers.get("content-type") || "").includes("application/json")) return Response.json({ error: "send JSON" }, { status: 415 });
    const text = await req.text();
    if (text.length > 12_000_000) return Response.json({ error: "that's too many cookies" }, { status: 413 });
    let body: unknown;
    try { body = JSON.parse(text); } catch { return Response.json({ error: "bad json" }, { status: 400 }); }
    const cookies = cleanCookies(Array.isArray(body) ? body : (body as { cookies?: unknown })?.cookies);
    if (!cookies.length) return Response.json({ error: "no usable cookies in that" }, { status: 400 });
    const meta = await saveVault(me.id, cookies);
    if ("error" in meta) return Response.json(meta, { status: 503 });
    // If the browser is already running, update it now rather than at its next start.
    const live = await bcall("/ctl/cookies", me.id, { method: "POST", body: JSON.stringify(cookies), headers: { "content-type": "application/json" } }, 30_000).then((r) => r.ok).catch(() => false);
    return Response.json({ ok: true, ...meta, live });
  }
  return Response.json({ error: "unknown op" }, { status: 400 });
}

export async function DELETE() {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  await deleteVault(me.id);
  await bcall("/ctl/cookies", me.id, { method: "DELETE" }).catch(() => null);
  return Response.json({ ok: true });
}
