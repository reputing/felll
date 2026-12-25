import { background, env } from "./db";

// Tells kuro what a member is playing, so their Discord status card can show it (kuro app/api/cupcake-now). By account
// id, never handle: a name can change hands. Goes over the KURO service binding, so it never leaves Cloudflare.
type Now = { title: string; image?: string | null; episode?: number; season?: number; malId?: number; media?: "movie" | "tv"; imdb?: string } | { stop: true };

export async function tellKuro(uid: string, now: Now) {
  const e = await env();
  const { KURO, KIRARI_SERVICE_KEY: key } = e;
  if (!KURO || !key) return;
  await background(
    KURO.fetch(new Request("https://kuro.rip/api/cupcake-now", { method: "POST", headers: { "content-type": "application/json", "x-kirari-key": key }, body: JSON.stringify({ uid, ...now }) }))
      .then((r) => { if (!r.ok) console.log("kuro didn't take what's playing:", r.status); }),
  );
}
