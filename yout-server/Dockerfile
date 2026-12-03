# yout: downloads YouTube videos onto the container's own disk for cupcake.gg/yout
# (beta). yt-dlp does the fetching, ffmpeg merges video+audio. Zero npm deps; node
# is also yt-dlp's JavaScript runtime for YouTube's player challenges.
FROM node:22-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates ffmpeg python3 python3-pip \
  && pip3 install --no-cache-dir --break-system-packages yt-dlp yt-dlp-ejs \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY server.mjs .
RUN mkdir -p /data && chown node:node /data
ENV PORT=8000 DATA_DIR=/data
EXPOSE 8000
USER node
CMD ["node", "server.mjs"]
