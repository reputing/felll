// Fronts the yout container. Only cupcake calls this, so every request must carry
// the shared key; without it the worker answers 401 and never wakes the container.
import { Container, getContainer } from "@cloudflare/containers";

export class YoutContainer extends Container {
  constructor(ctx, env) {
    super(ctx, env);
    this.defaultPort = 8000;
    // Finished files move to the library (R2) within seconds; only ones that
    // failed to archive linger on this disk, and the server deletes those after
    // FILE_TTL_HOURS.
    this.sleepAfter = "6h";
    // CALLBACK_URL is where a finished download reports to, so cupcake can copy it into the library (R2).
    this.envVars = { YT_COOKIES: env.YT_COOKIES || "", FILE_TTL_HOURS: env.FILE_TTL_HOURS || "24", YOUT_KEY: env.YOUT_KEY || "", CALLBACK_URL: env.CALLBACK_URL || "" };
  }
}

function sameKey(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export default {
  async fetch(request, env) {
    if (!sameKey(request.headers.get("x-yout-key") || "", env.YOUT_KEY || "")) {
      return new Response("unauthorized", { status: 401 });
    }
    return getContainer(env.YOUT_CONTAINER).fetch(request);
  },
};
