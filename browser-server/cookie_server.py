#!/usr/bin/env python3
"""Cookie control for the member's browser. Listens on :6902 (reached only through the container-worker, which checks the
shared key) and puts the member's own cookies into the running Chromium over its DevTools port, which is bound to
127.0.0.1 inside this container and never exposed. Cookies are held in memory and in ~/cookies.json (the container's own disk),
and re-injected whenever Chromium restarts, so closing the browser does not log you out."""
import asyncio, json, os, threading, time, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import websockets

FILE = os.path.expanduser("~/cookies.json")
DEVTOOLS = "http://127.0.0.1:9222"
state = {"cookies": [], "injected_for": None, "injected": 0, "failed": 0, "at": 0}
lock = threading.Lock()
SAME = {"no_restriction": "None", "none": "None", "lax": "Lax", "strict": "Strict"}


def load():
    try:
        with open(FILE) as f:
            state["cookies"] = json.load(f)
    except Exception:
        state["cookies"] = []


def to_cdp(c):
    """chrome.cookies.getAll() shape (what the extension sends) -> a CDP CookieParam."""
    if not isinstance(c, dict) or not c.get("name") or not c.get("domain"):
        return None
    out = {"name": str(c["name"]), "value": str(c.get("value", "")), "domain": str(c["domain"]), "path": str(c.get("path") or "/"),
           "secure": bool(c.get("secure")), "httpOnly": bool(c.get("httpOnly"))}
    ss = SAME.get(str(c.get("sameSite", "")).lower())
    if ss:
        out["sameSite"] = ss
    if ss == "None":
        out["secure"] = True  # Chrome refuses SameSite=None without Secure
    if not c.get("session") and c.get("expirationDate"):
        out["expires"] = float(c["expirationDate"])
    return out


async def cdp(ws, mid, method, params=None):
    await ws.send(json.dumps({"id": mid, "method": method, "params": params or {}}))
    while True:
        m = json.loads(await ws.recv())
        if m.get("id") == mid:
            return m


async def inject(ws_url, cookies):
    ok = bad = 0
    async with websockets.connect(ws_url, max_size=None) as ws:
        batch = [x for x in map(to_cdp, cookies) if x]
        r = await cdp(ws, 1, "Storage.setCookies", {"cookies": batch})
        if "error" not in r:
            return len(batch), 0
        # One bad cookie fails the whole batch, so fall back to one at a time and count what sticks.
        mid = 2
        for c in batch:
            r = await cdp(ws, mid, "Network.setCookie", c); mid += 1
            if r.get("result", {}).get("success"):
                ok += 1
            else:
                bad += 1
    return ok, bad


async def clear(ws_url):
    async with websockets.connect(ws_url, max_size=None) as ws:
        await cdp(ws, 1, "Storage.clearCookies", {})


def browser_ws():
    try:
        with urllib.request.urlopen(DEVTOOLS + "/json/version", timeout=2) as r:
            return json.load(r).get("webSocketDebuggerUrl")
    except Exception:
        return None


def watcher():
    """Whenever a (new) Chromium is up and we hold cookies it has not been given, give them."""
    while True:
        time.sleep(1)
        try:
            ws = browser_ws()
            with lock:
                cookies, done = list(state["cookies"]), state["injected_for"]
            if ws and cookies and done != ws:
                ok, bad = asyncio.run(inject(ws, cookies))
                with lock:
                    state.update(injected_for=ws, injected=ok, failed=bad, at=int(time.time()))
        except Exception as e:  # keep watching, the next tick tries again
            print("inject:", e, flush=True)


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        with lock:
            s = {"held": len(state["cookies"]), "injected": state["injected"], "failed": state["failed"], "at": state["at"], "browser": bool(state["injected_for"]) or bool(browser_ws())}
        self.reply(200, s)

    def do_POST(self):
        n = int(self.headers.get("content-length") or 0)
        if n > 40_000_000:
            return self.reply(413, {"error": "too many cookies"})
        try:
            cookies = json.loads(self.rfile.read(n))
            assert isinstance(cookies, list)
        except Exception:
            return self.reply(400, {"error": "bad json"})
        with lock:
            state["cookies"] = cookies; state["injected_for"] = None  # make the watcher inject on its next tick
        with open(FILE, "w") as f:
            os.chmod(FILE, 0o600); json.dump(cookies, f)
        self.reply(200, {"held": len(cookies)})

    def do_DELETE(self):
        with lock:
            state.update(cookies=[], injected_for=None, injected=0, failed=0)
        try:
            os.remove(FILE)
        except OSError:
            pass
        ws = browser_ws()
        if ws:
            try:
                asyncio.run(clear(ws))
            except Exception:
                pass
        self.reply(200, {"held": 0})


if __name__ == "__main__":
    load()
    threading.Thread(target=watcher, daemon=True).start()
    ThreadingHTTPServer(("0.0.0.0", 6902), H).serve_forever()
