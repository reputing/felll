// Chiptune sound: effects and a looping tune, synthesised with WebAudio (no audio files).
export type Sfx = "hit" | "heavy" | "block" | "blast" | "beam" | "jump" | "ko" | "ult" | "select" | "back" | "round" | "fight" | "charge" | "boom" | "heal" | "slash" | "shot";

export class Audio8 {
  ctx: AudioContext | null = null; master!: GainNode; sfxG!: GainNode; musG!: GainNode;
  vol = { master: .7, music: .6, sfx: .8 };
  private timer = 0; private step = 0; private nextT = 0; private tune = 0; private playing = false;
  private ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") void this.ctx.resume(); return this.ctx; }
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    this.ctx = new C(); this.master = this.ctx.createGain(); this.sfxG = this.ctx.createGain(); this.musG = this.ctx.createGain();
    this.sfxG.connect(this.master); this.musG.connect(this.master); this.master.connect(this.ctx.destination); this.apply();
    return this.ctx;
  }
  unlock() { this.ensure(); }
  setVolumes(master: number, music: number, sfx: number) { this.vol = { master: master / 10, music: music / 10, sfx: sfx / 10 }; this.apply(); }
  private apply() { if (!this.ctx) return; this.master.gain.value = this.vol.master * .5; this.musG.gain.value = this.vol.music * .5; this.sfxG.gain.value = this.vol.sfx; }
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, dest: AudioNode, at = 0) {
    const c = this.ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .02);
  }
  private noiseBufs = new Map<number, AudioBuffer>();
  private noise(dur: number, vol: number, dest: AudioNode, hp = 0, at = 0) {
    const c = this.ctx!, key = Math.round(dur * 1000);
    // one decaying noise burst per length, built once: this used to allocate and fill a fresh buffer for every hit sound
    let b = this.noiseBufs.get(key);
    if (!b) {
      const n = Math.floor(c.sampleRate * dur); b = c.createBuffer(1, n, c.sampleRate); const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      this.noiseBufs.set(key, b);
    }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g);
    if (hp) { const f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = hp; g.connect(f); f.connect(dest); } else g.connect(dest);
    s.start(c.currentTime + at);
  }
  sfx(k: Sfx) {
    if (!this.ensure() || this.vol.sfx <= 0) return; const d = this.sfxG;
    switch (k) {
      case "hit": this.noise(.09, .5, d, 800); this.tone("square", 220, 90, .09, .3, d); break;
      case "heavy": this.noise(.22, .8, d, 300); this.tone("square", 150, 40, .25, .5, d); this.tone("sawtooth", 90, 30, .3, .4, d); break;
      case "block": this.tone("square", 600, 500, .05, .25, d); this.noise(.04, .3, d, 3000); break;
      case "blast": this.tone("square", 900, 300, .18, .25, d); this.tone("triangle", 450, 700, .15, .2, d); break;
      case "beam": this.tone("sawtooth", 200, 600, .7, .25, d); this.tone("square", 400, 800, .7, .15, d); this.noise(.7, .25, d, 1500); break;
      case "jump": this.tone("square", 260, 520, .11, .18, d); break;
      case "ko": this.noise(.5, .8, d, 200); this.tone("sawtooth", 300, 40, .7, .5, d); break;
      case "ult": this.tone("sawtooth", 100, 900, .6, .4, d); this.tone("square", 200, 1800, .6, .2, d); this.noise(.5, .3, d, 2000, .1); break;
      case "select": this.tone("square", 700, 1000, .06, .2, d); break;
      case "back": this.tone("square", 500, 300, .08, .2, d); break;
      case "round": this.tone("square", 440, 440, .12, .3, d); this.tone("square", 660, 660, .12, .3, d, .13); break;
      case "fight": this.tone("square", 523, 523, .1, .35, d); this.tone("square", 659, 659, .1, .35, d, .1); this.tone("square", 784, 1046, .3, .4, d, .2); break;
      case "charge": this.tone("sawtooth", 120, 500, .5, .2, d); break;
      case "boom": this.noise(.7, 1, d, 60); this.tone("sawtooth", 120, 25, .8, .6, d); break;
      case "heal": this.tone("triangle", 600, 1200, .3, .25, d); this.tone("triangle", 900, 1500, .3, .2, d, .1); break;
      case "slash": this.noise(.1, .5, d, 2500); this.tone("sawtooth", 1200, 400, .09, .2, d); break;
      case "shot": this.noise(.05, .6, d, 1200); this.tone("square", 700, 120, .06, .3, d); break;
    }
  }
  // ---- a little looping tune, one per stage ----
  private static SCALES = [[0, 3, 5, 7, 10], [0, 2, 3, 7, 8], [0, 2, 4, 7, 9], [0, 3, 5, 6, 7], [0, 2, 5, 7, 9], [0, 1, 5, 7, 8], [0, 2, 3, 5, 7], [0, 3, 7, 10, 12]];
  playMusic(tune: number) {
    if (!this.ensure()) return; this.tune = tune; if (this.playing) return; this.playing = true; this.step = 0; this.nextT = this.ctx!.currentTime + .1;
    this.timer = window.setInterval(() => this.sched(), 60);
  }
  stopMusic() { this.playing = false; clearInterval(this.timer); }
  private sched() {
    const c = this.ctx; if (!c || !this.playing) return;
    const sc = Audio8.SCALES[this.tune % 8], bpm = 128 + (this.tune % 4) * 8, dt = 60 / bpm / 2, root = 45 + (this.tune * 2) % 7;
    while (this.nextT < c.currentTime + .25) {
      const s = this.step, bar = Math.floor(s / 16) % 4, deg = [0, 3, 2, 4][bar];
      const at = Math.max(0, this.nextT - c.currentTime), hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
      if (s % 2 === 0) this.tone("triangle", hz(root - 12 + sc[deg % 5]), hz(root - 12 + sc[deg % 5]), dt * 1.6, .5, this.musG, at);
      const pat = [0, 2, 4, 2, 3, 1, 4, 3][s % 8], oct = (s % 16 > 7) ? 12 : 0;
      if (s % 4 !== 3) this.tone("square", hz(root + 12 + oct + sc[(pat + deg) % 5]), hz(root + 12 + oct + sc[(pat + deg) % 5]), dt * .9, .16, this.musG, at);
      if (s % 2 === 1) this.noise(.03, .12, this.musG, 6000, at);
      if (s % 8 === 0) this.noise(.06, .2, this.musG, 200, at);
      this.nextT += dt; this.step++;
    }
  }
}
