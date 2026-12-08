// Copies the proxy's browser-side files out of node_modules into public/ (generated, git-ignored).
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from "node:fs";
const nm = "node_modules";
for (const d of ["uv", "baremux"]) { rmSync(`public/${d}`, { recursive: true, force: true }); mkdirSync(`public/${d}`, { recursive: true }); }
for (const f of ["uv.bundle.js", "uv.client.js", "uv.handler.js", "uv.sw.js"]) cpSync(`${nm}/@titaniumnetwork-dev/ultraviolet/dist/${f}`, `public/uv/${f}`);
for (const f of ["index.mjs", "worker.js"]) cpSync(`${nm}/@mercuryworkshop/bare-mux/dist/${f}`, `public/baremux/${f}`);
cpSync(`${nm}/eruda/eruda.js`, "public/eruda.js");
cpSync("src/uv.config.js", "public/uv/uv.config.js");
for (const f of ["sw.js", "transport.mjs", "app.html", "app.js", "start.html", "_headers"]) cpSync(`src/${f}`, `public/${f}`);
// Strip source-map pointers so devtools in the visitor's tab doesn't try to fetch maps that aren't served.
for (const f of ["uv/uv.bundle.js", "uv/uv.client.js", "uv/uv.handler.js", "uv/uv.sw.js", "baremux/index.mjs", "baremux/worker.js", "eruda.js"]) {
  const p = `public/${f}`; writeFileSync(p, readFileSync(p, "utf8").replace(/\/\/# sourceMappingURL=.*$/gm, ""));
}
console.log("built");
