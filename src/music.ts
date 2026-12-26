export const BLEACH_TRACKS: Track[] = [
  { id: "treachery", title: "Treachery", video: "0kYq-E8BJgU", album: "The DiamondDust Rebellion", mood: "Dark orchestral battle" },
  { id: "number-one", title: "Number One (Vocal)", video: "9xya0oO5WgA", album: "Original Soundtrack 1", mood: "Iconic vocal battle theme" },
  { id: "precipice", title: "On the Precipice of Defeat", video: "KEKx6Yv4OYk", album: "Original Soundtrack 1", mood: "Epic orchestral opening" },
  { id: "invasion", title: "Invasion", video: "JOHNtL9HhTE", album: "The DiamondDust Rebellion", mood: "High-energy confrontation" },
  { id: "nothing", title: "Nothing Can Be Explained (Vocal)", video: "X34igEEtrac", album: "Original Soundtrack 1", mood: "Dramatic vocal theme" },
  { id: "battle-ignition", title: "Battle Ignition", video: "fKyEtIAUgAA", album: "Original Soundtrack 1", mood: "Fast battle instrumental" },
  { id: "number-one-instrumental", title: "Number One (Instrumental)", video: "kG4C1VP3YBk", album: "Original Soundtrack 4", mood: "Instrumental battle theme" },
] as const;

export type Track = { id: string; title: string; video: string; album: string; mood: string };
export type TrackId = string;
export type MusicStatus = "idle" | "loading" | "playing" | "paused" | "blocked" | "error";
export type MusicState = { trackId: TrackId; muted: boolean; globalMuted: boolean; ducked: boolean; visible: boolean; status: MusicStatus; error: string };

// ---- user-added YouTube tracks -------------------------------------------
const CUSTOM_KEY = "bc-custom-tracks";

export type CustomTrack = Track & { custom: true };

export function customTracks(): CustomTrack[] {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(CUSTOM_KEY);
    const list = raw ? (JSON.parse(raw) as CustomTrack[]) : [];
    return Array.isArray(list) ? list.filter((t) => t && typeof t.video === "string" && /^[\w-]{11}$/.test(t.video)) : [];
  } catch { return []; }
}

const saveCustom = (list: CustomTrack[]) => {
  try { if (typeof localStorage !== "undefined") localStorage.setItem(CUSTOM_KEY, JSON.stringify(list.slice(-20))); } catch { /* private mode */ }
};

/** Accepts a full YouTube link (watch, youtu.be, shorts, embed) or a bare video id. */
export function parseYouTube(input: string): string | null {
  const raw = input.trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  const patterns = [/[?&]v=([\w-]{11})/, /youtu\.be\/([\w-]{11})/, /\/shorts\/([\w-]{11})/, /\/embed\/([\w-]{11})/, /\/live\/([\w-]{11})/];
  for (const re of patterns) {
    const m = raw.match(re);
    if (m) return m[1];
  }
  return null;
}

export function addCustomTrack(input: string, title?: string): { ok: boolean; error?: string; id?: string } {
  const video = parseYouTube(input);
  if (!video) return { ok: false, error: "Paste a YouTube link like https://youtu.be/XXXXXXXXXXX" };
  const list = customTracks();
  const existing = list.find((t) => t.video === video);
  if (existing) return { ok: true, id: existing.id };
  if (list.length >= 20) return { ok: false, error: "You can save 20 links — remove one first." };
  const id = `custom-${video}`;
  list.push({ id, video, title: (title || "My track").slice(0, 40), album: "My YouTube link", mood: "Your pick", custom: true });
  saveCustom(list);
  return { ok: true, id };
}

export function removeCustomTrack(id: string) {
  saveCustom(customTracks().filter((t) => t.id !== id));
}

export function allTracks(): Track[] { return [...BLEACH_TRACKS, ...customTracks()]; }
export const isCustom = (id: string) => id.startsWith("custom-");

export function getTrack(id: string): Track { return allTracks().find((t) => t.id === id) ?? BLEACH_TRACKS[0]; }
export const trackURL = (track: Track) => `https://www.youtube.com/watch?v=${track.video}`;

const TRACK_KEY = "bc-bleach-track";
const MUTE_KEY = "bc-bleach-muted";
const read = (key: string) => { try { return typeof localStorage === "undefined" ? null : localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { if (typeof localStorage !== "undefined") localStorage.setItem(key, value); } catch { /* private browsing */ } };

let state: MusicState = { trackId: getTrack(read(TRACK_KEY) ?? "").id, muted: read(MUTE_KEY) === "1", globalMuted: false, ducked: false, visible: false, status: "idle", error: "" };
const listeners = new Set<() => void>();
const update = (patch: Partial<MusicState>) => {
  const next = { ...state, ...patch };
  if (Object.keys(patch).every((key) => next[key as keyof MusicState] === state[key as keyof MusicState])) return;
  state = next; listeners.forEach((fn) => fn());
};

type Player = {
  playVideo(): void; pauseVideo(): void; cueVideoById(video: string): void; loadVideoById(video: string): void; seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void; mute(): void; unMute(): void; getIframe(): HTMLIFrameElement; destroy(): void;
};
type PlayerOptions = {
  width: number; height: number; videoId: string; host: string;
  playerVars: Record<string, string | number>;
  events: { onReady?: () => void; onStateChange?: (event: { data: number }) => void; onError?: (event: { data: number }) => void; onAutoplayBlocked?: () => void };
};
type Youtube = { Player: new (element: HTMLElement, options: PlayerOptions) => Player };
declare global { interface Window { YT?: Youtube; onYouTubeIframeAPIReady?: () => void; } }

let host: HTMLElement | null = null;
let player: Player | null = null;
let ready = false;
let activated = false;
let loaded = "";
let api: Promise<void> | null = null;
let apiTimer: ReturnType<typeof setTimeout> | undefined;
let fadeTimer: ReturnType<typeof setInterval> | undefined;
let currentVolume = 0;

const volume = () => state.globalMuted || state.muted ? 0 : state.ducked ? 13 : 52;

function applyVolume() {
  if (!player || !ready) return;
  const target = volume();
  if (state.globalMuted) player.mute(); else player.unMute();
  if (fadeTimer) clearInterval(fadeTimer);
  const from = currentVolume, start = performance.now(), duration = state.ducked ? 220 : 350;
  if (Math.abs(from - target) < 1 || from === 0 || state.globalMuted || state.muted) { currentVolume = target; player.setVolume(target); return; }
  fadeTimer = setInterval(() => {
    if (!player || !ready) { clearInterval(fadeTimer); return; }
    const t = Math.min(1, (performance.now() - start) / duration);
    currentVolume = from + (target - from) * (1 - (1 - t) ** 3);
    player.setVolume(Math.round(currentVolume));
    if (t === 1) { clearInterval(fadeTimer); fadeTimer = undefined; }
  }, 35);
}

function errorMessage(code: number) {
  if (code === 101 || code === 150) return "YouTube disabled embedding for this track. Try another track or open it on YouTube.";
  if (code === 100) return "This track is unavailable. Try another Bleach track.";
  if (code === 153) return "YouTube blocked playback. Open the track on YouTube or try again.";
  return "The track could not load. Try another track or open it on YouTube.";
}

function queue(track: Track, play: boolean) {
  if (!player || !ready) return;
  const changed = loaded !== track.video;
  if (changed) {
    loaded = track.video;
    if (play) player.loadVideoById(track.video); else player.cueVideoById(track.video);
  } else if (play) player.playVideo();
  if (play) update({ status: "loading", error: "" });
}

function startPlayback() {
  if (state.muted || state.globalMuted) return;
  activated = true;
  if (player && ready) queue(getTrack(state.trackId), true);
  else { update({ status: "loading", error: "" }); void ensureApi().catch(() => update({ status: "error", error: "Could not reach YouTube. Check your connection or open the track directly." })); }
}

function createPlayer() {
  if (!host || !window.YT?.Player || player) return;
  const element = document.createElement("div"); host.appendChild(element);
  const track = getTrack(state.trackId); loaded = track.video;
  player = new window.YT.Player(element, {
    width: 240, height: 200, videoId: track.video, host: "https://www.youtube-nocookie.com",
    playerVars: { controls: 1, playsinline: 1, rel: 0, enablejsapi: 1, origin: window.location.origin },
    events: {
      onReady: () => {
        ready = true;
        const frame = player?.getIframe();
        if (frame) { frame.title = `Bleach OST: ${getTrack(state.trackId).title} (official YouTube player)`; frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin"); frame.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen"); }
        applyVolume();
        if (activated && !state.muted && !state.globalMuted) startPlayback();
        else if (loaded !== getTrack(state.trackId).video) queue(getTrack(state.trackId), false);
        else update({ status: state.muted ? "paused" : "idle" });
      },
      onStateChange: (event) => {
        if (event.data === 1) update({ status: "playing", error: "" });
        else if (event.data === 3) update({ status: "loading", error: "" });
        else if (event.data === 2) {
          if (!state.muted && !state.globalMuted && state.status === "playing") { update({ status: "paused", muted: true }); write(MUTE_KEY, "1"); }
          else update({ status: "paused" });
        } else if (event.data === 0) {
          if (!state.muted && !state.globalMuted && activated) { player?.seekTo(0, true); player?.playVideo(); }
          else update({ status: "paused" });
        } else if (event.data === 5 && state.muted) update({ status: "paused" });
      },
      onError: (event) => update({ status: "error", error: errorMessage(event.data) }),
      onAutoplayBlocked: () => update({ status: "blocked", visible: true, error: "Your browser blocked autoplay. Tap Play or open the player to start." }),
    },
  });
}

function ensureApi() {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) { createPlayer(); return Promise.resolve(); }
  if (api) return api;
  api = new Promise<void>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { previous?.(); if (apiTimer) clearTimeout(apiTimer); createPlayer(); resolve(); };
    const script = document.createElement("script"); script.src = "https://www.youtube.com/iframe_api"; script.async = true; script.id = "bleach-youtube-api";
    script.onerror = () => { if (apiTimer) clearTimeout(apiTimer); script.remove(); api = null; reject(new Error("YouTube API unavailable")); };
    apiTimer = setTimeout(() => { script.remove(); api = null; reject(new Error("YouTube API timed out")); }, 12000);
    document.head.appendChild(script);
  });
  return api;
}

export const soundtrack = {
  getSnapshot: () => state,
  subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  mount: (element: HTMLElement) => {
    host = element;
    if (window.YT?.Player && (activated || state.visible)) createPlayer();
    return () => {
      if (host !== element) return;
      host = null;
      if (fadeTimer) clearInterval(fadeTimer);
      player?.destroy(); player = null; ready = false; loaded = ""; currentVolume = 0;
    };
  },
  unlock: () => { if (!state.muted && !state.globalMuted && state.status !== "playing") startPlayback(); },
  play: () => { update({ muted: false, status: "loading", error: "" }); write(MUTE_KEY, "0"); startPlayback(); },
  pause: () => { update({ muted: true, status: "paused", error: "" }); write(MUTE_KEY, "1"); if (player && ready) player.pauseVideo(); },
  setMuted: (muted: boolean) => { if (muted) soundtrack.pause(); else soundtrack.play(); },
  setGlobalMuted: (muted: boolean) => { update({ globalMuted: muted }); applyVolume(); },
  duck: (ducked: boolean) => { update({ ducked }); applyVolume(); },
  select: (id: string) => {
    const track = getTrack(id); update({ trackId: track.id, status: state.muted ? "paused" : "loading", error: "" }); write(TRACK_KEY, track.id);
    if (player && ready) queue(track, !state.muted && !state.globalMuted);
    else if (!state.muted && !state.globalMuted) startPlayback();
  },
  show: () => { update({ visible: true }); void ensureApi().catch(() => update({ status: "error", error: "Could not reach YouTube. Check your connection or open the track directly." })); },
  hide: () => update({ visible: false }),
  retry: () => { update({ status: "loading", error: "" }); if (player && ready) queue(getTrack(state.trackId), true); else void ensureApi().catch(() => update({ status: "error", error: "Could not reach YouTube. Check your connection or open the track directly." })); },
};
