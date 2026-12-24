import { currentUser } from "@/lib/auth";
import { EXCLUDE_BLOCKED, blockedChapter, blockedManga, isBlocked } from "@/lib/manga-blocklist";

// Same-origin proxy for the MangaDex JSON API. The browser can't always read
// api.mangadex.org directly (CORS), so the reader calls /api/md/* and we forward
// it server-side. Page images still load straight from the MangaDex CDN (an
// <img> needs no CORS). Members only, and only the calls lib/manga.ts makes, so
// that the blocklist (lib/manga-blocklist.ts) can't be walked around.
const ID = "[0-9a-f-]{36}";
const LIST = /^manga$/, TAGS = /^manga\/tag$/;
const TITLE = new RegExp(`^manga/${ID}$`, "i"), FEED = new RegExp(`^manga/(${ID})/feed$`, "i"), AT_HOME = new RegExp(`^at-home/server/(${ID})$`, "i");

const gone = () => Response.json({ error: "not available" }, { status: 404 });

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (!(await currentUser())) return new Response("sign in first", { status: 401 });
  const p = (await params).path.join("/");
  const feed = FEED.exec(p), atHome = AT_HOME.exec(p);
  if (!(LIST.test(p) || TAGS.test(p) || TITLE.test(p) || feed || atHome)) return gone();
  let url = `https://api.mangadex.org/${p}${new URL(req.url).search}`;
  if (LIST.test(p)) url += `${url.includes("?") ? "&" : "?"}${EXCLUDE_BLOCKED}`;
  let upstream: Response;
  try {
    if (feed && (await blockedManga(feed[1]))) return gone();
    if (atHome && (await blockedChapter(atHome[1]))) return gone();
    upstream = await fetch(url, { headers: { accept: "application/json", "user-agent": "cupcake.gg/1.0 (+https://cupcake.gg)" } });
  } catch {
    return Response.json({ error: "mangadex unreachable" }, { status: 502 });
  }
  let body = await upstream.text();
  if (upstream.ok && (LIST.test(p) || TITLE.test(p))) {
    try {
      const json = JSON.parse(body);
      if (TITLE.test(p) && isBlocked(json.data)) return gone();
      // The list query leaves these out, but a member's own query options can loosen that (excludedTagsMode),
      // so they are dropped from the answer too.
      if (LIST.test(p)) body = JSON.stringify({ ...json, data: json.data.filter((m: Parameters<typeof isBlocked>[0]) => !isBlocked(m)) });
    } catch {
      return Response.json({ error: "mangadex unreachable" }, { status: 502 });
    }
  }
  // at-home URLs carry short-lived tokens; never cache those. Lists/details are fine briefly.
  const cache = atHome ? "no-store" : "public, max-age=120";
  return new Response(body, { status: upstream.status, headers: { "content-type": "application/json", "cache-control": cache } });
}
