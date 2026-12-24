// All sound effects are synthesized with WebAudio, so no asset files are needed.

let ctx: AudioContext | null = null;
let master: GainNode;
let noiseBuf: AudioBuffer;
let muted = false;

function ensure() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.5;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function env(vol: number, dur: number, delay: number, attack = 0.005) {
  const c = ensure();
  const g = c.createGain();
  const t = c.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  g.connect(master);
  return { g, t };
}

function tone(f: number, f2: number, dur: number, type: OscillatorType = "sine", vol = 0.3, delay = 0, attack = 0.005) {
  if (muted) return;
  const c = ensure();
  const { g, t } = env(vol, dur, delay, attack);
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  o.connect(g);
  o.start(t);
  o.stop(t + dur + attack + 0.05);
}

function noise(f: number, f2: number, dur: number, vol = 0.3, type: BiquadFilterType = "lowpass", delay = 0, attack = 0.005) {
  if (muted) return;
  const c = ensure();
  const { g, t } = env(vol, dur, delay, attack);
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const fl = c.createBiquadFilter();
  fl.type = type;
  fl.frequency.setValueAtTime(f, t);
  fl.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  s.connect(fl).connect(g);
  s.start(t, Math.random());
  s.stop(t + dur + attack + 0.05);
}

export const sfx = {
  setMuted(m: boolean) { muted = m; },
  unlock() { if (!muted) ensure(); },
  select() { tone(660, 880, 0.08, "triangle", 0.15); },
  move() { tone(180, 90, 0.12, "sine", 0.4); noise(1200, 300, 0.08, 0.2); },
  draw() { noise(2000, 9000, 0.35, 0.2, "bandpass"); tone(900, 1800, 0.3, "triangle", 0.08); },
  whoosh() { noise(300, 3500, 0.3, 0.35, "bandpass", 0, 0.1); },
  clash() { [1250, 1870, 2630, 3400].forEach((f) => tone(f, f * 0.98, 0.45, "square", 0.05)); noise(6000, 2000, 0.15, 0.4, "highpass"); },
  stab() { noise(3000, 200, 0.18, 0.5); tone(220, 60, 0.2, "sawtooth", 0.2); },
  boom() { tone(120, 28, 0.9, "sine", 0.9); noise(900, 60, 0.9, 0.8); },
  cannon() { tone(160, 30, 0.5, "square", 0.4); noise(3000, 100, 0.6, 0.9); },
  charge() { tone(120, 1400, 0.9, "sawtooth", 0.12, 0, 0.4); },
  zap() { for (let i = 0; i < 6; i++) { noise(8000, 1500, 0.07, 0.35, "bandpass", i * 0.05); tone(1400 - i * 150, 90, 0.1, "sawtooth", 0.12, i * 0.05); } },
  magic() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f * 1.01, 0.7, "sine", 0.12, i * 0.09, 0.05)); },
  crumble() { for (let i = 0; i < 12; i++) noise(700 - i * 30, 90, 0.14, 0.45, "lowpass", i * 0.07 + Math.random() * 0.04); },
  shatter() { for (let i = 0; i < 18; i++) tone(2000 + Math.random() * 4000, 1500 + Math.random() * 2000, 0.15, "triangle", 0.08, Math.random() * 0.35); noise(9000, 4000, 0.35, 0.4, "highpass"); },
  neigh() { [0, 0.09, 0.18, 0.27, 0.36].forEach((d, i) => tone(1100 - i * 130, 800 - i * 120, 0.11, "sawtooth", 0.12, d)); },
  cry() { tone(220, 330, 0.18, "sawtooth", 0.15, 0, 0.03); tone(330, 260, 0.25, "sawtooth", 0.15, 0.16, 0.03); },
  check() { tone(740, 740, 0.15, "square", 0.12); tone(554, 554, 0.3, "square", 0.12, 0.16); },
  fanfare() { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, f, i === 6 ? 0.9 : 0.18, "sawtooth", 0.14, i * 0.15, 0.02)); },
  lose() { [392, 370, 330, 262].forEach((f, i) => tone(f, f * 0.97, 0.45, "triangle", 0.2, i * 0.3, 0.03)); },
};
