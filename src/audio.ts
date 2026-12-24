// Cinematic sound design is synthesized locally; the licensed orchestral track is served with the game.
let ctx: AudioContext | null = null;
let master: GainNode;
let dry: GainNode;
let wet: ConvolverNode;
let noiseBuf: AudioBuffer;
let music: HTMLAudioElement | null = null;
let muted = false;
let musicMuted = false;
let ducked = false;
let fadeTimer: ReturnType<typeof setInterval> | undefined;

function ensure() {
  if (!ctx) {
    const Audio = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return null;
    ctx = new Audio();
    master = ctx.createGain(); master.gain.value = 0.64;
    dry = ctx.createGain(); dry.gain.value = 0.82; dry.connect(master);
    const reverbGain = ctx.createGain(); reverbGain.gain.value = 0.26;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -15; compressor.knee.value = 18; compressor.ratio.value = 3; compressor.attack.value = 0.004; compressor.release.value = 0.24;
    master.connect(compressor).connect(ctx.destination);
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.65), ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3.4) * 0.55;
    }
    const reverb = ctx.createConvolver(); reverb.buffer = impulse;
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 4200;
    reverb.connect(filter).connect(reverbGain).connect(master);
    wet = reverb; // sources can feed the shared reverb directly
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

function musicVolume() {
  if (!music) return;
  const target = muted || musicMuted ? 0 : ducked ? 0.13 : 0.31;
  if (fadeTimer) clearInterval(fadeTimer);
  const from = music.volume, start = performance.now(), duration = ducked ? 260 : 520;
  if (Math.abs(from - target) < 0.01) { music.volume = target; return; }
  fadeTimer = setInterval(() => {
    if (!music) return;
    const t = Math.min(1, (performance.now() - start) / duration);
    music.volume = from + (target - from) * (1 - (1 - t) ** 3);
    if (t === 1) { clearInterval(fadeTimer); fadeTimer = undefined; }
  }, 25);
}

function playMusic() {
  if (muted || musicMuted || typeof document === "undefined") return;
  if (!music) {
    music = new Audio(new URL("audio/the-rise-of-heroes.mp3", document.baseURI).href);
    music.loop = true; music.preload = "auto"; music.volume = 0;
    music.addEventListener("error", () => { /* effects still work if the track cannot load */ });
  }
  musicVolume();
  if (music.paused) void music.play().catch(() => { /* autoplay restrictions; retry on the next gesture */ });
}

type Options = { attack?: number; pan?: number; reverb?: number };
function env(vol: number, dur: number, delay: number, opts: Options = {}) {
  const c = ensure(); if (!c) return null;
  const g = c.createGain(); const t = c.currentTime + delay;
  const attack = Math.min(opts.attack ?? 0.008, dur * 0.35);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + attack);
  const p = c.createStereoPanner(); p.pan.value = opts.pan ?? 0;
  g.connect(p).connect(dry);
  if (opts.reverb) { const send = c.createGain(); send.gain.value = opts.reverb; p.connect(send).connect(wet); }
  return { c, g, t, attack };
}

function tone(f: number, f2: number, dur: number, type: OscillatorType = "sine", vol = 0.3, delay = 0, opts: Options = {}) {
  if (muted) return;
  const e = env(vol, dur, delay, opts); if (!e) return;
  const { c, g, t, attack } = e; const o = c.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur + attack);
  o.connect(g); o.start(t); o.stop(t + dur + attack + 0.05);
}

function noise(f: number, f2: number, dur: number, vol = 0.3, type: BiquadFilterType = "lowpass", delay = 0, opts: Options = {}, q = 0.7) {
  if (muted) return;
  const e = env(vol, dur, delay, opts); if (!e) return;
  const { c, g, t, attack } = e; const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur + attack);
  s.connect(fl).connect(g); s.start(t, Math.random()); s.stop(t + dur + attack + 0.05);
}

function brass(notes: number[], spacing: number, vol = 0.11) {
  notes.forEach((f, i) => {
    const d = i * spacing, length = i === notes.length - 1 ? 0.85 : 0.26;
    tone(f, f, length, "sawtooth", vol, d, { attack: 0.045, reverb: 0.65, pan: -0.15 });
    tone(f * 1.006, f * 1.006, length, "sawtooth", vol * 0.42, d, { attack: 0.07, reverb: 0.75, pan: 0.18 });
    tone(f / 2, f / 2, length + 0.15, "triangle", vol * 0.75, d, { attack: 0.025, reverb: 0.35 });
  });
}

function impact(strength = 1) {
  tone(115, 31, 0.85, "sine", 0.72 * strength, 0, { attack: 0.008, reverb: 0.32 });
  tone(58, 28, 1.15, "sine", 0.32 * strength, 0.04, { attack: 0.015 });
  noise(2200, 80, 0.62, 0.62 * strength, "lowpass", 0, { attack: 0.004, reverb: 0.25 });
  noise(8500, 1800, 0.13, 0.36 * strength, "highpass", 0, { attack: 0.002, pan: 0.15 });
}

export const sfx = {
  isMuted() { return muted; }, isMusicMuted() { return musicMuted; },
  setMuted(m: boolean) { muted = m; if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.64, ctx.currentTime, 0.06); musicVolume(); if (!m) playMusic(); },
  setMusicMuted(m: boolean) { musicMuted = m; musicVolume(); if (!m) playMusic(); },
  duck(on: boolean) { ducked = on; musicVolume(); },
  unlock() { if (muted) return; ensure(); playMusic(); },
  select() { tone(784, 784, 0.14, "sine", 0.11, 0, { reverb: 0.6 }); tone(1175, 1175, 0.12, "triangle", 0.045, 0.035, { pan: 0.15, reverb: 0.5 }); },
  move() { tone(150, 48, 0.15, "sine", 0.34, 0, { attack: 0.004 }); noise(1250, 170, 0.13, 0.24, "lowpass", 0, { attack: 0.003 }); },
  draw() { noise(900, 7200, 0.38, 0.26, "bandpass", 0, { attack: 0.06, pan: -0.3 }, 1.4); tone(1650, 2450, 0.28, "triangle", 0.055, 0.04, { pan: 0.2, reverb: 0.7 }); tone(2830, 2900, 0.22, "sine", 0.035, 0.06, { pan: -0.2 }); },
  whoosh() { noise(350, 5600, 0.26, 0.44, "bandpass", 0, { attack: 0.09, pan: -0.25 }, 1.8); noise(5200, 450, 0.16, 0.21, "bandpass", 0.16, { attack: 0.02, pan: 0.3 }, 1.4); },
  clash() { [760, 1250, 1870, 2630, 3400].forEach((f, i) => tone(f, f * 0.94, 0.52 - i * 0.04, i % 2 ? "triangle" : "sine", 0.09 - i * 0.009, 0, { pan: i % 2 ? 0.3 : -0.25, reverb: 0.8 })); noise(7500, 1300, 0.24, 0.42, "highpass", 0, { attack: 0.002, reverb: 0.4 }); tone(135, 55, 0.18, "sine", 0.2); },
  stab() { noise(3700, 160, 0.23, 0.55, "lowpass", 0, { attack: 0.003, reverb: 0.25 }); tone(210, 48, 0.28, "triangle", 0.35, 0, { attack: 0.004 }); tone(1450, 170, 0.22, "sawtooth", 0.055, 0.015, { attack: 0.004, pan: 0.15 }); },
  boom() { impact(); },
  cannon() { impact(1.15); noise(3500, 120, 0.65, 0.66, "lowpass", 0.03, { attack: 0.006, reverb: 0.35 }); tone(165, 36, 0.55, "triangle", 0.28, 0, { attack: 0.006 }); },
  charge() { tone(95, 900, 0.85, "sawtooth", 0.08, 0, { attack: 0.24, pan: -0.15, reverb: 0.6 }); tone(145, 1340, 0.72, "triangle", 0.055, 0.06, { attack: 0.2, pan: 0.18, reverb: 0.55 }); noise(700, 4900, 0.72, 0.16, "bandpass", 0.05, { attack: 0.2 }, 1.2); },
  zap() { for (let i = 0; i < 6; i++) { noise(8000, 1000, 0.09, 0.28, "bandpass", i * 0.045, { attack: 0.003, pan: i % 2 ? 0.3 : -0.3 }, 2.4); tone(1900 - i * 175, 85, 0.13, "sawtooth", 0.055, i * 0.045, { attack: 0.003, reverb: 0.25 }); } },
  magic() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(f, f * 1.012, 0.8, "sine", 0.095, i * 0.085, { attack: 0.045, pan: (i % 2 ? 1 : -1) * 0.3, reverb: 0.9 }); tone(f / 2, f / 2, 0.75, "triangle", 0.025, i * 0.085, { attack: 0.07, reverb: 0.5 }); }); },
  crumble() { for (let i = 0; i < 15; i++) noise(1200 - i * 58, 75, 0.19, 0.34 - i * 0.009, "lowpass", i * 0.065 + Math.random() * 0.025, { attack: 0.003, pan: (Math.random() - 0.5) * 0.7, reverb: 0.3 }); },
  shatter() { for (let i = 0; i < 20; i++) tone(2100 + Math.random() * 4400, 1200 + Math.random() * 1800, 0.22, "triangle", 0.045, Math.random() * 0.35, { pan: (Math.random() - 0.5) * 1.3, reverb: 0.75 }); noise(8500, 3100, 0.4, 0.31, "highpass", 0, { attack: 0.004, reverb: 0.5 }); },
  neigh() { [0, 0.1, 0.2, 0.3, 0.4].forEach((d, i) => { tone(740 - i * 65, 450 - i * 45, 0.18, "sawtooth", 0.06, d, { attack: 0.025, reverb: 0.4 }); tone(1480 - i * 130, 900 - i * 90, 0.13, "triangle", 0.025, d, { attack: 0.02 }); }); },
  cry() { tone(190, 290, 0.25, "sawtooth", 0.075, 0, { attack: 0.035, reverb: 0.6 }); tone(290, 150, 0.34, "triangle", 0.1, 0.16, { attack: 0.04, reverb: 0.6 }); },
  battle() { impact(0.65); brass([196, 294, 392], 0.13, 0.07); },
  check() { brass([440, 349], 0.18, 0.13); },
  fanfare() { brass([392, 523, 659, 784, 659, 784, 1047], 0.15, 0.15); [392, 523, 659].forEach((f) => tone(f, f, 1.8, "sine", 0.045, 0.75, { attack: 0.3, reverb: 1 })); },
  lose() { brass([392, 370, 330, 262], 0.3, 0.08); tone(131, 115, 1.4, "sine", 0.12, 0.3, { attack: 0.1, reverb: 0.7 }); },
};
