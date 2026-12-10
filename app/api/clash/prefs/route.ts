import { memberOr401 } from "@/lib/auth";
import { first, run } from "@/lib/db";

// Cupcake Clash settings and key bindings, saved per member so they follow the account. The body is the game's own settings JSON.
export async function GET() {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  try {
    const row = await first<{ data: string }>("select data from clash_prefs where user_id = ?", me.id);
    return Response.json({ prefs: row ? JSON.parse(row.data) : null }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ prefs: null }, { headers: { "cache-control": "no-store" } });
  }
}

export async function POST(req: Request) {
  const me = await memberOr401();
  if (me instanceof Response) return me;
  const text = await req.text();
  if (text.length > 8000) return Response.json({ error: "too big" }, { status: 413 });
  let data: unknown; try { data = JSON.parse(text); } catch { return Response.json({ error: "bad" }, { status: 400 }); }
  if (!data || typeof data !== "object" || Array.isArray(data)) return Response.json({ error: "bad" }, { status: 400 });
  try {
    await run("insert into clash_prefs (user_id, data, updated_at) values (?, ?, unixepoch()) on conflict(user_id) do update set data = excluded.data, updated_at = unixepoch()", me.id, JSON.stringify(data));
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
  return Response.json({ ok: true });
}
