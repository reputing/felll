importScripts("sync.js");

// A service worker sleeps between events, so everything is driven by alarms and the cookie event, never by timers.
const run = async (force) => {
  try {
    const r = await syncNow({ force });
    chrome.action.setBadgeText({ text: r.error ? "!" : "" });
    if (r.error) chrome.action.setBadgeBackgroundColor({ color: "#e0457b" });
  } catch { /* offline: the next alarm tries again */ }
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("periodic", { periodInMinutes: 15 });
  run(true);
});
chrome.runtime.onStartup.addListener(() => { chrome.alarms.create("periodic", { periodInMinutes: 15 }); run(false); });

// Sign-ins land as cookie changes. Wait a minute after the last one so a login that sets ten cookies sends once.
chrome.cookies.onChanged.addListener(() => { chrome.alarms.create("settle", { delayInMinutes: 1 }); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "periodic" || a.name === "settle") run(false); });
