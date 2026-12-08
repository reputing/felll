# browser: a real Chromium in a virtual desktop, streamed to cupcake.gg/browser by KasmVNC (JPEG/WebP over a WebSocket,
# no UDP, so it works through a Cloudflare Container). Because it is the real browser, DevTools, inspect element and the
# console are Chrome's own and behave exactly as they do on your machine.
FROM debian:bookworm-slim

ARG KASM=1.3.4
ENV DEBIAN_FRONTEND=noninteractive LANG=C.UTF-8
# An optional extra CA (ca-bundle.crt beside this file), only for building behind a TLS-inspecting proxy. start.sh always
# matches, so the build works with or without it.
COPY start.sh ca-bundle.cr[t] /tmp/
RUN if [ -f /tmp/ca-bundle.crt ]; then export CURL_CA_BUNDLE=/tmp/ca-bundle.crt; fi \
  && apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl chromium openbox xdotool dbus-x11 x11-utils \
     fonts-noto fonts-noto-color-emoji fonts-liberation fonts-noto-cjk procps python3 python3-websockets \
  && curl -fsSL -o /tmp/kasm.deb https://github.com/kasmtech/KasmVNC/releases/download/v${KASM}/kasmvncserver_bookworm_${KASM}_amd64.deb \
  && apt-get install -y --no-install-recommends /tmp/kasm.deb \
  && rm -rf /tmp/kasm.deb /var/lib/apt/lists/*

RUN mkdir -p /tmp/.X11-unix && chmod 1777 /tmp/.X11-unix && useradd -m -s /bin/bash -u 1000 kasm
COPY --chown=kasm:kasm start.sh cookie_server.py /home/kasm/
RUN chmod +x /home/kasm/start.sh
USER kasm
WORKDIR /home/kasm
ENV HOME=/home/kasm DISPLAY=:1 PORT=6901
EXPOSE 6901 6902
CMD ["/home/kasm/start.sh"]
