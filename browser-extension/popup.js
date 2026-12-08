const ENDPOINT = "https://cupcake.gg/api/browser?op=cookies";
const go = document.getElementById("go"), out = document.getElementById("out"), only = document.getElementById("only");
chrome.storage.local.get("only", (s) => { only.value = s.only || ""; });
go.onclick = async () => {
  go.disabled = true; out.textContent = "reading cookies...";
  try {
    await chrome.storage.local.set({ only: only.value });
    const filters = only.value.split(",").map((x) => x.trim().toLowerCase().replace(/^\./, "")).filter(Boolean);
    let all = await chrome.cookies.getAll({});
    if (filters.length) all = all.filter((c) => filters.some((f) => c.domain.replace(/^\./, "").endsWith(f)));
    out.textContent = `sending ${all.length} cookies...`;
    const r = await fetch(ENDPOINT, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(all) });
    const j = await r.json().catch(() => ({}));
    out.textContent = r.ok ? `done: ${j.count} cookies from ${j.sites} sites` : (r.status === 401 || r.status === 403 ? "sign in to cupcake.gg in this browser first" : j.error || `failed (${r.status})`);
  } catch (e) { out.textContent = "couldn't reach cupcake.gg"; }
  go.disabled = false;
};
