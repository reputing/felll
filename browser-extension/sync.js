// Shared by the background worker and the popup. One place decides what gets sent and when.
const ENDPOINT = "https://cupcake.gg/api/browser?op=cookies";
const MIN_GAP_MS = 5 * 60 * 1000; // never post more than once per 5 minutes on its own

async function digest(list) {
  // value changes matter, expiry refreshes don't: sites bump expiry constantly and that would re-send everything
  const s = list.map((c) => `${c.domain}|${c.path}|${c.name}|${c.value}`).sort().join("\n");
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// force = the person pressed the button: skip the throttle and the "nothing changed" check
async function syncNow({ force = false } = {}) {
  const st = await chrome.storage.local.get(["only", "lastHash", "lastAt", "paused"]);
  if (!force && st.paused) return { skipped: "paused" };
  if (!force && st.lastAt && Date.now() - st.lastAt < MIN_GAP_MS) return { skipped: "recent" };
  const filters = (st.only || "").split(",").map((x) => x.trim().toLowerCase().replace(/^\./, "")).filter(Boolean);
  let all = await chrome.cookies.getAll({});
  if (filters.length) all = all.filter((c) => filters.some((f) => c.domain.replace(/^\./, "").endsWith(f)));
  if (!all.length) return { skipped: "empty" };
  const hash = await digest(all);
  if (!force && hash === st.lastHash) { await chrome.storage.local.set({ lastAt: Date.now() }); return { skipped: "unchanged" }; }
  const r = await fetch(ENDPOINT, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(all) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const signedOut = r.status === 401 || r.status === 403;
    const msg = signedOut ? "sign in to cupcake.gg in this browser first" : j.error || `failed (${r.status})`;
    await chrome.storage.local.set({ lastError: msg, lastErrorAt: Date.now() });
    return { error: msg, signedOut };
  }
  await chrome.storage.local.set({ lastHash: hash, lastAt: Date.now(), lastOk: { count: j.count, sites: j.sites, at: Date.now() }, lastError: "" });
  return { count: j.count, sites: j.sites };
}
