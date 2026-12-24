import type { PieceType } from "./game/info";
import { soundtrack } from "./music";

// Combat samples are bundled locally; Bleach music is streamed from the official YouTube player.
export const SFX_FILES = ["select", "move", "draw", "slash", "whoosh", "metal", "shield", "hit", "death", "fall", "glass", "crack", "rock", "cannon", "boom", "charge", "riser", "lightning", "magic", "ice", "fire", "neigh"] as const;
export type SampleName = typeof SFX_FILES[number];
const raw = new Map<SampleName, Promise<ArrayBuffer>>();
const decoded = new Map<SampleName, Promise<AudioBuffer>>();
const buffers = new Map<SampleName, AudioBuffer>();
let ctx: AudioContext | null = null;
let master: GainNode;
let dry: GainNode;
let wet: ConvolverNode;
let noiseBuf: AudioBuffer;
let muted = false;

function fetchSample(name: SampleName) {
  if (typeof document === "undefined") return null;
  let request = raw.get(name);
  if (!request) {
    request = fetch(new URL(`audio/sfx/${name}.ogg`, document.baseURI)).then((response) => {
      if (!response.ok) throw new Error(`Sound ${name}: ${response.status}`);
      return response.arrayBuffer();
    }).catch((error) => { raw.delete(name); throw error; });
    raw.set(name, request);
  }
  return request;
}

function decode(name: SampleName) {
  if (!ctx) return null;
  let promise = decoded.get(name);
  if (!promise) {
    const request = fetchSample(name); if (!request) return null;
    promise = request.then((data) => ctx!.decodeAudioData(data.slice(0))).then((buffer) => { buffers.set(name, buffer); return buffer; }).catch((error) => { decoded.delete(name); throw error; });
    decoded.set(name, promise);
  }
  return promise;
}

function preload() {
  for (const name of SFX_FILES) { void fetchSample(name)?.catch(() => {}); if (ctx) void decode(name)?.catch(() => {}); }
}

function ensure() {
  if (!ctx) {
    const Audio = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return null;
    ctx = new Audio();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.72;
    dry = ctx.createGain(); dry.gain.value = 0.9; dry.connect(master);
    const reverbGain = ctx.createGain(); reverbGain.gain.value = 0.22;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -13; compressor.knee.value = 16; compressor.ratio.value = 3; compressor.attack.value = 0.004; compressor.release.value = 0.22;
    master.connect(compressor).connect(ctx.destination);
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.35), ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3.4) * 0.5;
    }
    const reverb = ctx.createConvolver(); reverb.buffer = impulse;
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 4600;
    reverb.connect(filter).connect(reverbGain).connect(master);
    wet = reverb;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    preload();
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

type Options = { attack?: number; pan?: number; reverb?: number; rate?: number };

function sample(name: SampleName, vol = 0.6, delay = 0, opts: Options = {}) {
  if (muted) return false;
  const c = ensure(); if (!c) return false;
  const buffer = buffers.get(name);
  if (!buffer) { void decode(name)?.catch(() => {}); return false; }
  const source = c.createBufferSource(); source.buffer = buffer; source.playbackRate.value = opts.rate ?? 1;
  const gain = c.createGain(); gain.gain.value = vol;
  const pan = c.createStereoPanner(); pan.pan.value = opts.pan ?? 0;
  source.connect(gain).connect(pan).connect(dry);
  if (opts.reverb) { const send = c.createGain(); send.gain.value = opts.reverb; pan.connect(send).connect(wet); }
  source.onended = () => { source.disconnect(); gain.disconnect(); pan.disconnect(); };
  source.start(c.currentTime + delay);
  return true;
}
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
  if (!sample("boom", 0.55 * strength, 0, { reverb: 0.28 })) {
    tone(115, 31, 0.72, "sine", 0.65 * strength, 0, { attack: 0.008, reverb: 0.3 });
    noise(2200, 80, 0.5, 0.55 * strength, "lowpass", 0, { attack: 0.004, reverb: 0.2 });
  }
  tone(62, 28, 0.7, "sine", 0.22 * strength, 0, { attack: 0.01 });
  noise(6800, 950, 0.14, 0.18 * strength, "highpass", 0, { attack: 0.002, pan: 0.12 });
}

const vary = () => 0.94 + Math.random() * 0.12;

export const sfx = {
  isMuted() { return muted; }, isMusicMuted() { return soundtrack.getSnapshot().muted; },
  setMuted(m: boolean) { muted = m; if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.72, ctx.currentTime, 0.06); soundtrack.setGlobalMuted(m); if (!m) soundtrack.unlock(); },
  setMusicMuted(m: boolean) { soundtrack.setMuted(m); },
  duck(on: boolean) { soundtrack.duck(on); },
  unlock() { if (muted) return; ensure(); preload(); soundtrack.unlock(); },
  preload,
  select() { if (!sample("select", 0.48, 0, { rate: 1.12, pan: 0.1 })) tone(740, 920, 0.09, "triangle", 0.08, 0, { reverb: 0.3 }); },
  move() { if (!sample("move", 0.45, 0, { rate: 0.88 + Math.random() * 0.16 })) { tone(125, 55, 0.13, "sine", 0.3); noise(1150, 180, 0.1, 0.18, "lowpass"); } },
  draw() { if (!sample("draw", 0.58, 0, { rate: 1.04, pan: -0.13, reverb: 0.18 })) noise(900, 7200, 0.3, 0.22, "bandpass", 0, { attack: 0.045, pan: -0.3 }, 1.4); },
  whoosh() { if (!sample("whoosh", 0.48, 0, { rate: vary(), pan: -0.15 })) noise(350, 5600, 0.24, 0.38, "bandpass", 0, { attack: 0.07, pan: -0.25 }, 1.8); },
  clash() { sample("metal", 0.54, 0, { rate: vary(), pan: -0.17, reverb: 0.35 }); sample("shield", 0.22, 0.025, { rate: 1.1, pan: 0.15, reverb: 0.25 }); noise(7400, 1300, 0.14, 0.21, "highpass", 0, { attack: 0.002 }); },
  stab() { sample("slash", 0.52, 0, { rate: 1.08, pan: -0.15 }); sample("hit", 0.48, 0.04, { rate: 0.92, pan: 0.1 }); tone(140, 42, 0.25, "sine", 0.2, 0.03); },
  boom() { impact(); },
  cannon() { sample("cannon", 0.72, 0, { rate: 0.97, reverb: 0.3 }); sample("fire", 0.28, 0.02, { rate: 1.1 }); impact(0.48); },
  charge() { sample("charge", 0.36, 0, { rate: 1.08, pan: -0.12, reverb: 0.3 }); sample("riser", 0.24, 0, { rate: 1.35, pan: 0.12, reverb: 0.35 }); },
  zap() { sample("lightning", 0.58, 0, { rate: 1.13, pan: 0.12, reverb: 0.22 }); noise(8500, 1800, 0.13, 0.15, "highpass", 0, { attack: 0.002, pan: -0.12 }); },
  magic() { sample("magic", 0.52, 0, { rate: 1.04, reverb: 0.55 }); tone(523, 784, 0.65, "sine", 0.035, 0.05, { attack: 0.12, pan: -0.18, reverb: 0.7 }); },
  crumble() { for (let i = 0; i < 5; i++) sample("rock", 0.35 - i * 0.035, i * 0.13, { rate: 0.9 + i * 0.07, pan: (i % 2 ? 1 : -1) * 0.22, reverb: 0.28 }); },
  crack() { sample("crack", 0.45, 0, { rate: 0.92 + Math.random() * 0.2, pan: (Math.random() - 0.5) * 0.5, reverb: 0.3 }); },
  shatter() { sample("glass", 0.68, 0, { rate: 0.94, pan: -0.12, reverb: 0.35 }); sample("crack", 0.48, 0.055, { rate: 1.08, pan: 0.22, reverb: 0.4 }); sample("glass", 0.32, 0.18, { rate: 1.25, pan: 0.28, reverb: 0.3 }); },
  neigh() { if (!sample("neigh", 0.55, 0, { rate: 1.05, reverb: 0.25 })) tone(420, 220, 0.3, "triangle", 0.08, 0, { attack: 0.08, reverb: 0.4 }); },
  cry() { sample("death", 0.44, 0, { rate: 0.82, reverb: 0.3 }); tone(260, 95, 0.4, "triangle", 0.08, 0.05, { attack: 0.06, reverb: 0.4 }); },
  battle() { sample("riser", 0.27, 0, { rate: 1.35, reverb: 0.3 }); sample("shield", 0.24, 0.12, { rate: 0.82, reverb: 0.35 }); },
  check() { brass([440, 349], 0.18, 0.13); },
  fanfare() { brass([392, 523, 659, 784, 659, 784, 1047], 0.15, 0.15); [392, 523, 659].forEach((f) => tone(f, f, 1.8, "sine", 0.045, 0.75, { attack: 0.3, reverb: 1 })); },
  lose() { brass([392, 370, 330, 262], 0.3, 0.08); tone(131, 115, 1.4, "sine", 0.12, 0.3, { attack: 0.1, reverb: 0.7 }); },
  attack(piece: PieceType) {
    switch (piece) {
      case "p": sample("shield", 0.46, 0, { rate: 0.94, pan: -0.15 }); break;
      case "n": sample("neigh", 0.57, 0, { rate: 1.03, reverb: 0.25 }); break;
      case "b": sample("magic", 0.42, 0, { rate: 1.08, reverb: 0.5 }); break;
      case "r": sample("rock", 0.42, 0, { rate: 0.86, pan: -0.18 }); sample("shield", 0.25, 0.08, { rate: 0.8 }); break;
      case "q": sample("whoosh", 0.42, 0, { rate: 1.15, pan: 0.18 }); break;
      case "k": sample("riser", 0.32, 0.1, { rate: 1.3, reverb: 0.3 }); break;
    }
    if (buffers.size < 5) noise(450, 4700, 0.3, 0.2, "bandpass", 0, { attack: 0.07, pan: -0.12 }, 1.3);
  },
  hit(piece: PieceType) {
    switch (piece) {
      case "p": sample("slash", 0.57, 0, { rate: 1.08, pan: -0.15 }); sample("hit", 0.5, 0.025, { rate: 0.96 }); break;
      case "n": sample("slash", 0.48, 0, { rate: 0.82 }); sample("boom", 0.58, 0.04, { rate: 1.07, reverb: 0.25 }); break;
      case "b": sample("lightning", 0.62, 0, { rate: 1.02, reverb: 0.28 }); sample("magic", 0.28, 0.08, { rate: 0.9, reverb: 0.5 }); break;
      case "r": sample("cannon", 0.72, 0, { rate: 0.94, reverb: 0.28 }); sample("fire", 0.44, 0.04, { rate: 1.08 }); break;
      case "q": sample("slash", 0.6, 0, { rate: 1.15, pan: -0.2 }); sample("metal", 0.43, 0.035, { rate: 1.18, pan: 0.2, reverb: 0.3 }); break;
      case "k": sample("metal", 0.62, 0, { rate: 0.83, reverb: 0.35 }); sample("boom", 0.65, 0.035, { rate: 0.93, reverb: 0.3 }); sample("lightning", 0.3, 0.08, { rate: 1.1 }); break;
    }
    if (buffers.size < 5) { tone(125, 36, 0.45, "sine", 0.35, 0, { attack: 0.006 }); noise(6500, 700, 0.2, 0.3, "highpass", 0, { attack: 0.002 }); }
  },
  death(piece: PieceType) {
    switch (piece) {
      case "p": sample("death", 0.43, 0.08, { rate: 1.08 }); sample("fall", 0.25, 0.18, { rate: 1.2, pan: 0.15 }); break;
      case "n": sample("slash", 0.33, 0.08, { rate: 0.78, pan: 0.15 }); sample("fall", 0.42, 0.18, { rate: 0.82, reverb: 0.3 }); break;
      case "b": sample("magic", 0.47, 0.08, { rate: 0.82, reverb: 0.65 }); tone(659, 1047, 0.7, "sine", 0.06, 0.16, { attack: 0.1, reverb: 0.7 }); break;
      case "r": sample("rock", 0.55, 0.08, { rate: 0.9, pan: -0.18, reverb: 0.3 }); sample("fall", 0.28, 0.16, { rate: 0.75 }); break;
      case "q": sample("ice", 0.48, 0.08, { rate: 1.05, reverb: 0.4 }); sample("crack", 0.35, 0.18, { rate: 1.13, pan: 0.15 }); break;
      case "k": sample("death", 0.62, 0.08, { rate: 0.76, reverb: 0.35 }); sample("fall", 0.4, 0.2, { rate: 0.75 }); tone(196, 62, 0.85, "triangle", 0.12, 0.12, { attack: 0.07, reverb: 0.45 }); break;
    }
    if (buffers.size < 5) { tone(210, 65, 0.55, "triangle", 0.13, 0.08, { attack: 0.04, reverb: 0.4 }); noise(2100, 120, 0.3, 0.23, "lowpass", 0.08, { attack: 0.01 }); }
  },
};
