// Sexual content depicting children is never listed, searched, opened or read on cupcake, whatever a title's content
// rating says. MangaDex marks it with these two theme tags. Every server route that talks to MangaDex goes through here.
const BLOCKED_TAGS = [
  "2d1f5d56-a1e5-4d0d-a961-2193588b08ec", // Loli
  "ddefd648-5140-4e5f-ba18-4eca4071d19b", // Shota
];

/** Add to any MangaDex list or search query. */
export const EXCLUDE_BLOCKED = BLOCKED_TAGS.map((t) => `excludedTags[]=${t}`).join("&");

interface Tagged { attributes?: { tags?: { id?: string }[] } }
export const isBlocked = (manga: Tagged | null | undefined) => !!manga?.attributes?.tags?.some((t) => BLOCKED_TAGS.includes(t.id ?? ""));

const MD = "https://api.mangadex.org";
const HEADERS = { accept: "application/json", "user-agent": "cupcake.gg/1.0 (+https://cupcake.gg)" };

// A title's tags don't change between page views, so each id is looked up once per isolate. A lookup that fails is not
// remembered and throws: the caller must refuse rather than guess.
const verdicts = new Map<string, Promise<boolean>>();
function verdict(path: string, pick: (data: unknown) => Tagged | undefined): Promise<boolean> {
  let p = verdicts.get(path);
  if (!p) {
    p = fetch(`${MD}${path}`, { headers: HEADERS, signal: AbortSignal.timeout(10_000) }).then(async (r) => {
      if (!r.ok) throw new Error(`mangadex ${r.status}`);
      const manga = pick(((await r.json()) as { data?: unknown }).data);
      if (!manga?.attributes?.tags) throw new Error("mangadex: no tags in the answer");
      return isBlocked(manga);
    });
    verdicts.set(path, p);
    p.catch(() => verdicts.delete(path));
  }
  return p;
}

export const blockedManga = (id: string) => verdict(`/manga/${id}`, (d) => d as Tagged);

export const blockedChapter = (id: string) =>
  verdict(`/chapter/${id}?includes[]=manga`, (d) => (d as { relationships?: (Tagged & { type?: string })[] } | undefined)?.relationships?.find((r) => r.type === "manga"));
