// A bowl of buttercream in WebGL2: the piped height map (pipe.ts) lit as glossy frosting. A small second simulation keeps a
// "smear": drag across and the frosting comes with your finger, leaving a groove with raised lips, and slowly re-forms. When
// what is written changes, a spatula sweeps the old words away and the new ones are piped on.
import { pipeGround, pipeWords, type FrostContent, type FrostLayout } from "./pipe";

export interface FrostColors { base: string; shade: string; icing: string }

const VS = `#version 300 es
out vec2 uv;
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); uv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const SIM = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D S;
uniform vec2 px;
uniform vec4 brush;   // xy: the finger (0..1 from the top left), zw: how far it moved
uniform float heal, radius, aspect;
void main(){
  vec4 c = texture(S, uv);
  vec4 n = (texture(S, uv + vec2(px.x, 0.0)) + texture(S, uv - vec2(px.x, 0.0)) + texture(S, uv + vec2(0.0, px.y)) + texture(S, uv - vec2(0.0, px.y))) * 0.25;
  c = mix(c, n, 0.16) * heal;
  float moved = length(brush.zw);
  if (moved > 0.0) {
    vec2 k = vec2(1.0, aspect), b = brush.xy * k, a = (brush.xy - brush.zw) * k, q = uv * k, ab = b - a;
    float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 1e-7), 0.0, 1.0);
    float d = length(q - a - ab * t) / radius;
    float press = clamp(moved * 70.0, 0.0, 1.0);
    c.rg += brush.zw * exp(-d * d * 1.8) * 0.7;
    c.b += (-exp(-d * d * 2.6) * 0.085 + exp(-pow(d - 1.1, 2.0) * 7.0) * 0.05) * press;
  }
  c.rg = clamp(c.rg, -0.08, 0.08);
  c.b = clamp(c.b, -0.5, 0.36);
  o = c;
}`;

const DRAW = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D S, B, P, D;
uniform vec2 px;
uniform vec3 cBase, cShade, cIcing;
uniform float reveal, front;

// the surface at st: frosting, the words once they're piped, and sprinkles
vec4 piped(vec2 w, out float side, out float edge) {
  edge = front - (w.x + (w.y - 0.5) * 0.2);
  side = smoothstep(-0.008, 0.008, edge);
  return mix(texture(P, w), texture(B, w), side);
}
float surface(vec2 st) {
  vec4 s = texture(S, st);
  float side, edge;
  vec4 b = piped(st - s.rg, side, edge);
  float shown = mix(1.0, smoothstep(b.b - 0.02, b.b + 0.02, reveal), side);
  return b.r + b.g * shown * 0.42 + b.a * 0.15 + s.b * 0.36;
}
void main(){
  vec2 st = vec2(uv.x, 1.0 - uv.y);
  vec4 s = texture(S, st);
  vec2 w = st - s.rg;
  float side, edge;
  vec4 b = piped(w, side, edge);
  float shown = mix(1.0, smoothstep(b.b - 0.02, b.b + 0.02, reveal), side);
  vec2 ex = vec2(px.x * 1.5, 0.0), ey = vec2(0.0, px.y * 1.5);
  float hl = surface(st - ex), hr = surface(st + ex), hu = surface(st - ey), hd = surface(st + ey), here = surface(st);
  vec3 n = normalize(vec3((hl - hr) * 6.5, (hd - hu) * 6.5, 1.0));
  vec3 L = normalize(vec3(-0.5, 0.62, 0.62));
  float diff = clamp(dot(n, L) * 0.7 + 0.42, 0.0, 1.0);
  float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 48.0);
  float cav = clamp((hl + hr + hu + hd) * 0.25 - here, -0.04, 0.04);
  float icing = smoothstep(0.08, 0.34, b.g * shown);
  vec3 col = mix(mix(cShade, cIcing * 0.74 + cShade * 0.08, icing), mix(cBase, cIcing, icing), diff);
  // shadow thrown by what stands higher towards the light
  float thrown = surface(st - vec2(px.x, px.y) * 6.0) - here;
  col *= 1.0 - clamp(thrown * 1.5, 0.0, 0.34) * (1.0 - icing);
  col *= 1.0 - max(cav, 0.0) * 5.5;
  col += max(-cav, 0.0) * 1.1;
  col = mix(col, vec3(1.0), spec * 0.34 + pow(1.0 - n.z, 1.7) * 0.06);
  vec4 d = texture(D, w);
  col = mix(col, d.rgb * (0.66 + 0.44 * diff) + spec * 0.24, d.a);
  // the spatula's blade while it sweeps
  if (front < 1.3) col += exp(-edge * edge * 2600.0) * 0.22;
  vec2 v = st - vec2(0.42, 0.36);
  col *= 1.04 - dot(v, v) * 0.26;
  o = vec4(col, 1.0);
}`;

const rgb = (hex: string): [number, number, number] => {
  let h = hex.trim().replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  return Number.isFinite(n) ? [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] : [1, 0.6, 0.8];
};

export interface Frosting {
  /** `where` moves the words (and the places kept clear) to where they now belong on the resized stage */
  resize(cssW: number, cssH: number, where?: Pick<FrostContent, "box" | "clear"> | null): void;
  write(content: FrostContent, animate: boolean): void;
  paint(colors: FrostColors): void;
  /** drag from (x-dx, y-dy) to (x, y), in CSS pixels from the stage's top left */
  smear(x: number, y: number, dx: number, dy: number): void;
  /** draw a frame; true while it wants another */
  frame(now: number): boolean;
  destroy(): void;
}

/** Have the words, or the places kept clear, moved? */
const shifted = (a: Pick<FrostContent, "box" | "clear">, b: Pick<FrostContent, "box" | "clear">) => {
  const flat = (c: Pick<FrostContent, "box" | "clear">) => [c.box, ...(c.clear ?? [])].flat();
  const x = flat(a), y = flat(b);
  return x.length !== y.length || x.some((v, i) => Math.abs(v - y[i]) > 2e-3);
};

export function createFrosting(cv: HTMLCanvasElement, layout: FrostLayout, colors: FrostColors, still: boolean): Frosting | null {
  const gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const canSim = !still && !!gl.getExtension("EXT_color_buffer_float");

  const program = (fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("frosting shader:", gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const uniforms = new Map<string, WebGLUniformLocation | null>();
    const u = (name: string) => { if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(p, name)); return uniforms.get(name)!; };
    return { p, u };
  };
  const draw = program(DRAW), sim = program(SIM);
  if (!draw || !sim) return null;

  const texture = () => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const floats = (t: WebGLTexture, w: number, h: number, data: Float32Array | null) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, data);
  };
  const tex = { now: texture(), before: texture(), decor: texture(), a: texture(), b: texture() };
  const fbo = { a: gl.createFramebuffer()!, b: gl.createFramebuffer()! };

  let cssW = 1, cssH = 1, baseW = 1, baseH = 1, simW = 1, simH = 1;
  let ground: ReturnType<typeof pipeGround> | null = null;
  let content: FrostContent | null = null;
  let pixels: Float32Array | null = null;
  let front = 2, reveal = 2, sweptAt = 0, touchedAt = -1e9, dirty = true, live = false;
  let brush: [number, number, number, number] | null = null;
  let palette = colors;

  const clearSim = () => {
    for (const [t, f] of [[tex.a, fbo.a], [tex.b, fbo.b]] as const) {
      floats(t, simW, simH, null);
      if (!canSim) continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, simW, simH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  const build = () => {
    if (!content) return;
    ground = pipeGround(baseW, baseH, content.box, layout, content.clear);
    pixels = pipeWords(baseW, baseH, ground, content, layout);
    floats(tex.now, baseW, baseH, pixels);
    floats(tex.before, baseW, baseH, pixels);
    gl.bindTexture(gl.TEXTURE_2D, tex.decor);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ground.decor);
    dirty = true;
  };

  return {
    resize(w, h, where) {
      const moved = !!where && !!content && shifted(content, where);
      if (w < 2 || h < 2 || (!moved && Math.abs(w - cssW) < 2 && Math.abs(h - cssH) < 2)) return;
      if (where && content) content = { ...content, ...where };
      cssW = w; cssH = h;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.35);
      cv.width = Math.round(w * ratio);
      cv.height = Math.round(h * ratio);
      const k = Math.min(1.1, 1150 / w);
      baseW = Math.max(2, Math.round(w * k));
      baseH = Math.max(2, Math.round(h * k));
      simW = Math.max(2, Math.round(baseW / 3));
      simH = Math.max(2, Math.round(baseH / 3));
      clearSim();
      build();
    },
    write(next, animate) {
      const first = !content;
      const boxMoved = !!content && shifted(content, next);
      content = next;
      if (baseW < 2) return;
      if (first || boxMoved || !ground || !pixels) build();
      else {
        floats(tex.before, baseW, baseH, pixels);
        pixels = pipeWords(baseW, baseH, ground, next, layout);
        floats(tex.now, baseW, baseH, pixels);
      }
      if (animate && !still) { front = first ? 2 : -0.14; reveal = -0.05; sweptAt = 0; }
      else { front = 2; reveal = 2; }
      dirty = true;
    },
    paint(c) { palette = c; dirty = true; },
    smear(x, y, dx, dy) {
      if (!canSim) return;
      brush = [x / cssW, y / cssH, dx / cssW, dy / cssH];
      touchedAt = performance.now();
      live = true;
    },
    frame(now) {
      let more = false;
      if (reveal < 1.1) {
        if (!sweptAt) sweptAt = now;
        const t = now - sweptAt;
        const sweeping = front < 1.3;
        if (sweeping) { front = -0.14 + Math.min(1, t / 520) * 1.3; if (t >= 520) front = 2; }
        const piping = t - (sweeping || t < 520 ? 420 : 0);
        reveal = piping < 0 ? -0.05 : -0.05 + Math.min(1, piping / 1100) * 1.2;
        if (reveal >= 1.15) reveal = 2;
        more = reveal < 1.1;
        dirty = true;
      }
      if (live) {
        const quiet = now - touchedAt;
        gl.useProgram(sim.p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.b);
        gl.viewport(0, 0, simW, simH);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex.a);
        gl.uniform1i(sim.u("S"), 0);
        gl.uniform2f(sim.u("px"), 1 / simW, 1 / simH);
        gl.uniform4f(sim.u("brush"), ...(brush ?? [0, 0, 0, 0]));
        gl.uniform1f(sim.u("heal"), quiet < 1800 ? 0.996 : 0.972);
        gl.uniform1f(sim.u("radius"), Math.max(34, Math.min(70, cssW * 0.045)) / cssW);
        gl.uniform1f(sim.u("aspect"), cssH / cssW);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        brush = null;
        [tex.a, tex.b] = [tex.b, tex.a];
        [fbo.a, fbo.b] = [fbo.b, fbo.a];
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (quiet > 5200) { live = false; clearSim(); }
        more = more || live;
        dirty = true;
      }
      if (dirty) {
        dirty = false;
        gl.useProgram(draw.p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, cv.width, cv.height);
        [tex.a, tex.now, tex.before, tex.decor].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(draw.u("S"), 0);
        gl.uniform1i(draw.u("B"), 1);
        gl.uniform1i(draw.u("P"), 2);
        gl.uniform1i(draw.u("D"), 3);
        gl.uniform2f(draw.u("px"), 1 / baseW, 1 / baseH);
        gl.uniform3f(draw.u("cBase"), ...rgb(palette.base));
        gl.uniform3f(draw.u("cShade"), ...rgb(palette.shade));
        gl.uniform3f(draw.u("cIcing"), ...rgb(palette.icing));
        gl.uniform1f(draw.u("reveal"), reveal);
        gl.uniform1f(draw.u("front"), front);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      return more;
    },
    destroy() {
      Object.values(tex).forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(fbo.a);
      gl.deleteFramebuffer(fbo.b);
      gl.deleteProgram(draw.p);
      gl.deleteProgram(sim.p);
    },
  };
}
