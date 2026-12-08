// Open-source browser games that cupcake.gg serves from its own address. Each one is a static site published by its authors under a
// licence that lets anyone host and play it. /api/games/p/<id>/... fetches the files from the author's site (cached at the edge) and
// hands them back, so a player's browser only ever talks to cupcake.gg. Only the hosts listed here can be reached: this is not an open proxy.
export interface ProxiedGame { id: string; name: string; blurb: string; origin: string; entry: string; license: string; source: string; controls: string }

export const PROXIED_GAMES: ProxiedGame[] = [
  { id: "2048", name: "2048", blurb: "slide the tiles, make 2048.", origin: "https://gabrielecirulli.github.io", entry: "/2048/index.html", license: "MIT", source: "github.com/gabrielecirulli/2048", controls: "arrow keys / swipe" },
  { id: "clumsy-bird", name: "clumsy bird", blurb: "a flappy-style bird, made with melonJS.", origin: "https://ellisonleao.github.io", entry: "/clumsy-bird/index.html", license: "MIT", source: "github.com/ellisonleao/clumsy-bird", controls: "space / click" },
  { id: "hexgl", name: "hexgl", blurb: "a futuristic 3d racer in webgl.", origin: "https://hexgl.bkcore.com", entry: "/play/index.html", license: "MIT", source: "github.com/BKcore/HexGL", controls: "arrows / mouse, space" },
];

export const gameById = (id: string) => PROXIED_GAMES.find((g) => g.id === id);
const base = (id: string) => `/api/games/p/${id}/`;

/** The game runs in a sandboxed frame with no access to our cookies or storage, so it has no real localStorage. This gives it one that
 * lives in the page's window.name on the way in (the parent seeds it) and is posted back to the parent on every change, which keeps saves. */
const SHIM = `(function(){var ok=true;try{window.localStorage.length}catch(e){ok=false}if(ok)return;var d={};try{if(window.name.indexOf("cupcake-ls:")==0)d=JSON.parse(window.name.slice(11))}catch(e){}var t=0;function mk(keep){var s={getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?String(d[k]):null},setItem:function(k,v){d[k]=String(v);p()},removeItem:function(k){delete d[k];p()},clear:function(){d={};p()},key:function(i){return Object.keys(d)[i]||null}};Object.defineProperty(s,"length",{get:function(){return Object.keys(d).length}});function p(){if(!keep)return;clearTimeout(t);t=setTimeout(function(){try{parent.postMessage({type:"cupcake-ls",data:d},"*")}catch(e){}},250)}return s}var l=mk(true),m={};var ss={getItem:function(k){return k in m?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null}};Object.defineProperty(ss,"length",{get:function(){return Object.keys(m).length}});try{Object.defineProperty(window,"localStorage",{value:l,configurable:true});Object.defineProperty(window,"sessionStorage",{value:ss,configurable:true})}catch(e){}})();`;

/** Rewrites root-relative links so a page that assumes it lives at the top of its own site keeps working under /api/games/p/<id>/. */
export function rewriteHtml(html: string, id: string, dir: string): string {
  const p = base(id);
  let out = html
    // no third-party tracking or ads: any script that mentions them is dropped
    .replace(/<script\b[^>]*>(?:(?!<\/script>)[\s\S])*?<\/script>/gi, (m) => (/google-analytics|googletagmanager|googlesyndication|adsbygoogle|doubleclick/i.test(m) ? "" : m))
    .replace(/<ins\b[^>]*adsbygoogle[^>]*>[\s\S]*?<\/ins>/gi, "")
    .replace(/\b(src|href|action|data-src|poster)=("|')\/(?!\/)/gi, `$1=$2${p}`)
    .replace(/url\((["']?)\/(?!\/)/gi, `url($1${p}`);
  const tag = `<base href="${p}${dir}"><script>${SHIM}</script>`;
  out = /<head[^>]*>/i.test(out) ? out.replace(/<head[^>]*>/i, (m) => m + tag) : tag + out;
  return out;
}
export const rewriteCss = (css: string, id: string) => css.replace(/url\((["']?)\/(?!\/)/gi, `url($1${base(id)}`);

/** Fetches one file of a listed game. `path` is the part after the game id. */
export async function proxyGame(id: string, path: string, method: string): Promise<Response> {
  const game = gameById(id);
  if (!game) return new Response("not found", { status: 404 });
  if (method !== "GET" && method !== "HEAD") return new Response("method not allowed", { status: 405 });
  if (path.split("/").some((s) => s === ".." || s === ".")) return new Response("bad path", { status: 400 });
  const target = new URL(game.origin + "/" + path.replace(/^\/+/, ""));
  if (target.origin !== game.origin) return new Response("bad path", { status: 400 });
  const up = await fetch(target.toString(), { method, redirect: "manual", headers: { accept: "*/*", "user-agent": "cupcake-games/1.0" }, cf: { cacheEverything: true, cacheTtl: 86400 } } as RequestInit);
  if (up.status >= 300 && up.status < 400) {
    const loc = up.headers.get("location");
    try { const l = new URL(loc || "", target); if (l.origin === game.origin) return new Response(null, { status: 302, headers: { location: base(id) + l.pathname.replace(/^\//, "") + l.search } }); } catch { /* fall through */ }
    return new Response("not found", { status: 404 });
  }
  const type = up.headers.get("content-type") || "application/octet-stream";
  const headers = new Headers({ "content-type": type, "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff", "access-control-allow-origin": "*", "cross-origin-resource-policy": "cross-origin" });
  if (!up.ok) return new Response(method === "HEAD" ? null : "not found", { status: up.status === 404 ? 404 : 502, headers });
  if (/text\/html/i.test(type)) {
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1).replace(/^\/+/, "") : "";
    return new Response(method === "HEAD" ? null : rewriteHtml(await up.text(), id, dir), { status: 200, headers });
  }
  if (/text\/css/i.test(type)) return new Response(method === "HEAD" ? null : rewriteCss(await up.text(), id), { status: 200, headers });
  return new Response(method === "HEAD" ? null : up.body, { status: 200, headers });
}
