import { proxyGame } from "@/lib/games/proxied";

// cupcake.gg/api/games/p/<game>/<file>: serves a listed open-source browser game from our own address (see lib/games/proxied.ts).
// It is public on purpose: the game runs in a sandboxed frame without our cookies, so its own requests carry none, and only
// the few hosts named in the list can ever be reached.
type Ctx = { params: Promise<{ id: string; path?: string[] }> };
export async function GET(req: Request, ctx: Ctx) { const { id, path } = await ctx.params; return proxyGame(id, (path || []).join("/") + (new URL(req.url).search || ""), "GET"); }
export async function HEAD(req: Request, ctx: Ctx) { const { id, path } = await ctx.params; return proxyGame(id, (path || []).join("/") + (new URL(req.url).search || ""), "HEAD"); }
