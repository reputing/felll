#!/bin/bash
# One member's browser. Xvnc is the X server and the KasmVNC web client's server in one process (it serves the client on
# $PORT and streams the screen over a WebSocket); openbox keeps Chromium maximised; Chromium is the real thing, with its own
# DevTools. The container-worker in front of this checks the shared key, so no VNC password is needed here.
set -u
PORT="${PORT:-6901}"
W="${START_W:-1600}"; H="${START_H:-900}"

mkdir -p "$HOME/.vnc" "$HOME/.config/openbox" "$HOME/profile"
cat > "$HOME/.vnc/kasmvnc.yaml" <<YAML
network:
  protocol: http
  interface: 0.0.0.0
  websocket_port: $PORT
  ssl:
    require_ssl: false
desktop:
  allow_resize: true
encoding:
  max_frame_rate: 60
logging:
  level: 30
YAML

cat > "$HOME/.config/openbox/rc.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<openbox_config xmlns="http://openbox.org/3.4/rc">
  <applications>
    <application name="*"><maximized>yes</maximized><decor>no</decor></application>
  </applications>
  <keyboard></keyboard><mouse></mouse>
</openbox_config>
XML

# If Xvnc dies the container should too, so the worker starts a clean one.
Xvnc "$DISPLAY" -geometry "${W}x${H}" -depth 24 -SecurityTypes None -disableBasicAuth \
  -httpd /usr/share/kasmvnc/www -websocketPort "$PORT" -interface 0.0.0.0 -sslOnly 0 \
  -publicIP 127.0.0.1 -FrameRate 60 -AlwaysShared -RectThreads 0 -noreset >"$HOME/xvnc.log" 2>&1 &
XVNC=$!

for _ in $(seq 1 100); do xdpyinfo -display "$DISPLAY" >/dev/null 2>&1 && break; sleep 0.1; done

export XDG_RUNTIME_DIR="$HOME/run"; mkdir -p "$XDG_RUNTIME_DIR"; chmod 700 "$XDG_RUNTIME_DIR"
dbus-launch --exit-with-session openbox --config-file "$HOME/.config/openbox/rc.xml" >"$HOME/openbox.log" 2>&1 &

# Chromium comes back if it is closed, so a member is never left looking at an empty desktop. --no-sandbox because the
# container itself is the boundary (one VM per member, nothing else in it); software rendering because there is no GPU.
# Chromium's own sandbox when the kernel lets a normal user make a namespace (the Cloudflare VM does), --no-sandbox otherwise.
if unshare -Ur true 2>/dev/null; then SANDBOX=""; else SANDBOX="--no-sandbox"; fi
python3 "$HOME/cookie_server.py" >"$HOME/cookies.log" 2>&1 &

(
  while kill -0 "$XVNC" 2>/dev/null; do
    chromium $SANDBOX ${CHROMIUM_EXTRA:-} --user-data-dir="$HOME/profile" --no-first-run --no-default-browser-check \
      --remote-debugging-port=9222 --disable-dev-shm-usage --start-maximized --window-position=0,0 --window-size="$W,$H" \
      --password-store=basic --disable-features=Translate,MediaRouter --enable-unsafe-swiftshader \
      --disable-background-timer-throttling --disable-renderer-backgrounding \
      "${START_URL:-https://duckduckgo.com}" >"$HOME/chromium.log" 2>&1
    sleep 0.5
  done
) &

wait "$XVNC"
