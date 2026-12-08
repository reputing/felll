import { BareMuxConnection } from "/baremux/index.mjs";

const PARENTS = ["https://cupcake.gg", "https://www.cupcake.gg"];
const $ = (id) => document.getElementById(id);
const prefix = "/service/";
const SEARCH = "https://duckduckgo.com/?q=";

// ---- the sign-in token cupcake.gg hands over in the URL fragment, then wipes from the address bar ----------------------
const frag = new URLSearchParams(location.hash.slice(1));
let token = frag.get("t") || sessionStorage.getItem("bt") || "";
if (token) sessionStorage.setItem("bt", token);
history.replaceState(null, "", location.pathname);
const parentOrigin = PARENTS.find((o) => document.referrer.startsWith(o)) || null;

function show(title, body) {
  $("msgT").textContent = title; $("msgB").textContent = body; $("msg").classList.add("show");
  // Some browsers (Firefox, Safari) won't run service workers inside another site's frame; a tab of its own always works.
  $("msgB").append(...(window.top !== window && token ? [document.createElement("br"), Object.assign(document.createElement("a"), { textContent: "open the browser in its own tab", href: `${location.origin}/app.html#t=${encodeURIComponent(token)}`, target: "_blank", rel: "noopener", style: "display:inline-block;margin-top:12px;font-weight:800;color:#d6447f" })] : []));
}
const hide = () => $("msg").classList.remove("show");

// ---- the proxy: a service worker rewrites pages, the shared worker's transport sends requests to /relay --------------------
let conn;
async function setup() {
  if (!token) return show("sign in to use the browser", "open this from cupcake.gg/browser while signed in.");
  if (!("serviceWorker" in navigator) || !window.SharedWorker) return show("this browser can't run it", "it needs service workers and shared workers (current Chrome, Edge, Firefox or Safari).");
  conn = new BareMuxConnection("/baremux/worker.js");
  await conn.setTransport("/transport.mjs", [{ token }]);
  await new Promise((r) => { const s = document.createElement("script"); s.src = "/uv/uv.bundle.js"; s.onload = r; document.head.append(s); });
  await new Promise((r) => { const s = document.createElement("script"); s.src = "/uv/uv.config.js"; s.onload = r; document.head.append(s); });
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: prefix });
  if (!reg.active) await new Promise((res) => { const w = reg.installing || reg.waiting; if (!w) return res(); w.addEventListener("statechange", () => { if (w.state === "activated") res(); }); });
}

// Tokens last a while; ask the parent page for a fresh one before this one runs out.
function expiry(t) { return Number((t.split(".")[1]) || 0) * 1000; }
setInterval(() => { if (token && parentOrigin && expiry(token) - Date.now() < 20 * 60 * 1000) parent.postMessage({ type: "need-token" }, parentOrigin); }, 60_000);
addEventListener("message", async (e) => {
  if (e.source === parent && parentOrigin && e.origin === parentOrigin && e.data?.type === "token" && typeof e.data.token === "string") {
    token = e.data.token; sessionStorage.setItem("bt", token);
    if (conn) await conn.setTransport("/transport.mjs", [{ token }]);
  } else if (e.origin === location.origin && e.data?.type === "go") { go(e.data.value); }
});

// ---- addresses -----------------------------------------------------------------------------------------------------------
function resolve(input) {
  const v = input.trim();
  if (!v) return "";
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) return v;
  if (!/\s/.test(v) && (/^localhost(:\d+)?(\/|$)/.test(v) || /^[^\s/]+\.[a-z]{2,}(:\d+)?(\/|$|\?|#)/i.test(v) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/|$)/.test(v))) return "https://" + v;
  return SEARCH + encodeURIComponent(v);
}
const proxied = (url) => prefix + self.__uv$config.encodeUrl(url);
function real(frameUrl) {
  try { const p = new URL(frameUrl, location.href); if (p.pathname.startsWith(prefix)) return self.__uv$config.decodeUrl(p.pathname.slice(prefix.length) + p.search + p.hash); if (p.pathname === "/start.html" || p.pathname === "/start") return ""; return p.href; } catch { return ""; }
}

// ---- tabs ----------------------------------------------------------------------------------------------------------------
let tabs = [], active = null, nextId = 1;
const cur = () => tabs.find((t) => t.id === active);

function mkTab(url) {
  const f = document.createElement("iframe");
  f.allow = "fullscreen; clipboard-read; clipboard-write; autoplay; encrypted-media; picture-in-picture; geolocation; microphone; camera";
  f.setAttribute("allowfullscreen", "");
  const t = { id: nextId++, frame: f, title: "new tab", url: "", dev: null };
  f.addEventListener("load", () => onLoad(t));
  $("stage").append(f);
  tabs.push(t);
  select(t.id);
  nav(t, url);
  return t;
}
function nav(t, url) { t.url = url || ""; t.frame.src = url ? proxied(url) : "/start.html"; render(); }
function select(id) { active = id; for (const t of tabs) t.frame.classList.toggle("on", t.id === id); render(); const t = cur(); if (t && !t.url) setTimeout(() => $("addr").focus(), 0); }
function close(id) {
  const i = tabs.findIndex((t) => t.id === id); if (i < 0) return;
  tabs[i].frame.remove(); tabs.splice(i, 1);
  if (!tabs.length) return void mkTab("");
  if (active === id) select(tabs[Math.min(i, tabs.length - 1)].id);
  render(); save();
}
function go(value) { const u = resolve(value); const t = cur(); if (t) { nav(t, u); save(); } }

function render() {
  $("tabs").replaceChildren(...tabs.map((t) => {
    const d = document.createElement("div"); d.className = "tab" + (t.id === active ? " on" : "");
    const s = document.createElement("span"); s.textContent = t.title || t.url || "new tab";
    const x = document.createElement("b"); x.textContent = "×"; x.title = "close tab";
    x.onclick = (e) => { e.stopPropagation(); close(t.id); };
    d.append(s, x); d.onclick = () => select(t.id); d.onauxclick = (e) => { if (e.button === 1) close(t.id); };
    return d;
  }), Object.assign(document.createElement("button"), { id: "plus", textContent: "+", title: "new tab", onclick: () => mkTab("") }));
  const t = cur();
  if (t && document.activeElement !== $("addr")) $("addr").value = t.url || "";
  const w = t?.frame.contentWindow;
  $("back").disabled = !t?.url; $("fwd").disabled = !t?.url;
  for (const k of ["inspect", "console", "network", "sources"]) $("d-" + k).classList.toggle("on", !!t?.dev && t.dev === k);
  document.title = t?.title ? `${t.title} · browser` : "browser";
}

function onLoad(t) {
  let w; try { w = t.frame.contentWindow; w.document; } catch { return; }
  if (/^\/start(\.html)?$/.test(w.location.pathname)) { t.title = "new tab"; t.url = ""; } else {
    t.url = real(w.location.href) || t.url;
    const title = (w.document.title || "").trim(); t.title = title || (t.url ? new URL(t.url).hostname : "new tab");
  }
  // F12 and ctrl+shift+i/j/c inside the page. Keys pressed in a frame never reach the parent, so listen in the frame.
  try { w.addEventListener("keydown", keys, true); } catch { /* sealed */ }
  if (t.dev) { t.devReady = false; openDev(t, t.dev); }
  render(); save();
}
// The page can change its address or title without a load (single-page sites): look again now and then.
setInterval(() => {
  const t = cur(); if (!t) return;
  try { const w = t.frame.contentWindow; if (/^\/start(\.html)?$/.test(w.location.pathname)) return; const u = real(w.location.href), ti = (w.document.title || "").trim(); if ((u && u !== t.url) || (ti && ti !== t.title)) { if (u) t.url = u; if (ti) t.title = ti; render(); save(); } } catch { /* mid-navigation */ }
}, 700);

// ---- inspector: eruda (elements, console, network, sources) injected into the proxied page ---------------------------------
const PANELS = { inspect: "elements", console: "console", network: "network", sources: "sources" };
function openDev(t, kind) {
  const w = t.frame.contentWindow;
  const finish = () => {
    try {
      const e = w.eruda;
      if (!t.devReady) { e.init({ defaults: { displaySize: 60, transparency: 1, theme: "Light" }, tool: ["console", "elements", "network", "resources", "sources", "info"] }); t.devReady = true; }
      try { e._entryBtn.hide(); } catch { /* version without it */ }
      // show() first, then pick the tool: naming a tool in the same call can leave the panel closed right after init.
      e.show();
      setTimeout(() => {
        try { e.show(PANELS[kind]); } catch { /* tool missing */ }
        if (kind === "inspect") { try { w.document.getElementById("eruda").shadowRoot.querySelector(".eruda-elements .eruda-control .eruda-icon-select")?.click(); } catch { /* panel not ready */ } }
      }, 60);
    } catch { show("couldn't open the inspector", "this page blocks it. reload and try again."); setTimeout(hide, 2500); }
  };
  if (w.eruda) return finish();
  // The script element is made in THIS window and then handed over, so the page's rewriting never sees its address
  // (the proxy would otherwise try to fetch /eruda.js through the relay).
  const s = document.createElement("script"); s.src = "/eruda.js"; s.onload = finish;
  (w.document.head || w.document.documentElement).appendChild(s);
}
function toggleDev(kind) {
  const t = cur(); if (!t || !t.url) return;
  const w = t.frame.contentWindow;
  if (t.dev === kind) { t.dev = null; try { w.eruda?.hide(); w.eruda?.destroy(); t.devReady = false; } catch { /* gone */ } }
  else { t.dev = kind; openDev(t, kind); }
  render();
}
function keys(e) {
  const k = e.key.toLowerCase();
  if (e.key === "F12" || (e.ctrlKey && e.shiftKey && (k === "i" || k === "j"))) { e.preventDefault(); toggleDev("console"); }
  else if (e.ctrlKey && e.shiftKey && k === "c") { e.preventDefault(); toggleDev("inspect"); }
  else if ((e.ctrlKey || e.metaKey) && k === "l") { e.preventDefault(); $("addr").focus(); $("addr").select(); }
  else if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); $("back").click(); }
  else if (e.altKey && e.key === "ArrowRight") { e.preventDefault(); $("fwd").click(); }
}
addEventListener("keydown", keys);

// ---- toolbar -------------------------------------------------------------------------------------------------------------
$("go").onsubmit = (e) => { e.preventDefault(); go($("addr").value); $("addr").blur(); };
$("addr").onfocus = () => $("addr").select();
$("back").onclick = () => { try { cur().frame.contentWindow.history.back(); } catch { /* none */ } };
$("fwd").onclick = () => { try { cur().frame.contentWindow.history.forward(); } catch { /* none */ } };
$("reload").onclick = () => { const t = cur(); if (t?.url) nav(t, t.url); };
for (const k of ["inspect", "console", "network", "sources"]) $("d-" + k).onclick = () => toggleDev(k);

// ---- open tabs survive a refresh -----------------------------------------------------------------------------------------
function save() { try { localStorage.setItem("tabs", JSON.stringify({ urls: tabs.map((t) => t.url), at: tabs.findIndex((t) => t.id === active) })); } catch { /* full */ } }

try { await setup(); } catch (e) { show("couldn't start the browser", String(e?.message || e)); }
if ($("msg").classList.contains("show") === false) {
  let saved = null; try { saved = JSON.parse(localStorage.getItem("tabs") || "null"); } catch { /* none */ }
  const urls = saved?.urls?.length ? saved.urls : [""];
  urls.forEach((u) => mkTab(u));
  if (saved && tabs[saved.at]) select(tabs[saved.at].id);
}
