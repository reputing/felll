const go = document.getElementById("go"), out = document.getElementById("out"), only = document.getElementById("only"), paused = document.getElementById("paused"), status = document.getElementById("status");
const ago = (t) => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : `${Math.floor(s / 86400)} days ago`; };
function show(s) {
  status.textContent = s.lastError ? `last try failed: ${s.lastError}` : s.lastOk ? `last sync ${ago(s.lastOk.at)}: ${s.lastOk.count} cookies from ${s.lastOk.sites} sites` : "no sync yet";
}
chrome.storage.local.get(["only", "paused", "lastOk", "lastError"], (s) => { only.value = s.only || ""; paused.checked = !!s.paused; show(s); });
paused.onchange = () => chrome.storage.local.set({ paused: paused.checked });
go.onclick = async () => {
  go.disabled = true; out.textContent = "sending...";
  try {
    await chrome.storage.local.set({ only: only.value });
    const r = await syncNow({ force: true });
    out.textContent = r.error || `done: ${r.count} cookies from ${r.sites} sites`;
    if (!r.error) chrome.action.setBadgeText({ text: "" });
    show(await chrome.storage.local.get(["lastOk", "lastError"]));
  } catch { out.textContent = "couldn't reach cupcake.gg"; }
  go.disabled = false;
};
