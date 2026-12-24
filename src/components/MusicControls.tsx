import { useEffect, useRef, useSyncExternalStore } from "react";
import { BLEACH_TRACKS, getTrack, soundtrack, trackURL } from "../music";
import { sfx } from "../audio";
import { cn } from "../utils/cn";

const useMusic = () => useSyncExternalStore(soundtrack.subscribe, soundtrack.getSnapshot, soundtrack.getSnapshot);

export function MusicControls({ compact = false }: { compact?: boolean }) {
  const state = useMusic();
  const track = getTrack(state.trackId);
  const playing = state.status === "playing" || state.status === "loading";
  const play = () => { if (state.globalMuted) sfx.setMuted(false); if (state.muted || !playing || state.globalMuted) soundtrack.play(); else soundtrack.pause(); };
  const status = state.globalMuted ? "Sound is muted" : state.status === "error" || state.status === "blocked" ? state.error : state.status === "loading" ? "Loading official track…" : state.status === "playing" ? "Playing · official YouTube audio" : state.muted ? "Music is off" : "Tap Play to start";
  return (
    <section aria-label="Bleach soundtrack controls" className={cn("rounded-xl border border-amber-200/15 bg-black/25 p-3 text-left", compact && "p-2")}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-200">🎵 Bleach OST</span>
        <div className="flex gap-1">
          <button type="button" aria-label={state.globalMuted || state.muted || !playing ? "Play music" : "Pause music"} aria-pressed={!state.muted && !state.globalMuted} onClick={play} className="rounded-md border border-white/15 px-2 py-1 text-[11px] font-bold text-amber-50 transition hover:border-amber-300/60 hover:text-amber-200">{state.globalMuted ? "🔇 Off" : state.muted ? "▶ Off" : playing ? "⏸ On" : "▶ Play"}</button>
          <button type="button" aria-label="Open music player" onClick={soundtrack.show} className="rounded-md border border-white/15 px-2 py-1 text-[11px] font-bold text-amber-50 transition hover:border-amber-300/60 hover:text-amber-200">Player</button>
        </div>
      </div>
      <select aria-label="Bleach soundtrack" value={state.trackId} onChange={(e) => soundtrack.select(e.target.value)} className="w-full rounded-lg border border-white/15 bg-[#181223] px-2 py-1.5 text-xs font-semibold text-amber-50 outline-none focus:border-amber-300">
        {BLEACH_TRACKS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
      <div className={cn("mt-1 flex flex-wrap items-center gap-x-1 text-[10px] leading-snug", state.status === "error" || state.status === "blocked" ? "text-amber-300" : "text-stone-400")}>
        <span aria-live="polite">{status}</span>
        <span aria-hidden="true">·</span>
        <a className="underline hover:text-amber-200" href={trackURL(track)} target="_blank" rel="noreferrer">YouTube</a>
      </div>
    </section>
  );
}

export function MusicPlayer() {
  const state = useMusic();
  const track = getTrack(state.trackId);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => { if (host.current) return soundtrack.mount(host.current); }, []);
  return (
    <section aria-label="Bleach music player" aria-hidden={!state.visible} data-testid="music-player" className={cn("fixed bottom-3 right-3 z-[60] w-[min(18rem,calc(100vw-1.5rem))] rounded-2xl border border-amber-200/30 bg-[#14101f] p-2 text-amber-50 shadow-2xl shadow-black/70", state.visible ? "visible" : "invisible pointer-events-none")}>
      <div className="mb-1 flex items-center justify-between gap-2 px-1">
        <div className="min-w-0"><div className="truncate text-xs font-bold text-amber-200">{track.title}</div><div className="text-[10px] text-stone-400">Shiro Sagisu · BLEACH OST</div></div>
        <button type="button" aria-label="Minimize music player" onClick={soundtrack.hide} className="rounded-md border border-white/15 px-2 py-1 text-xs hover:border-amber-300/60">×</button>
      </div>
      <div ref={host} className="h-[200px] w-full overflow-hidden rounded-lg bg-black [&>iframe]:h-full [&>iframe]:w-full" />
      <div className="mt-1 flex items-center justify-between gap-2 px-1 text-[10px] text-stone-400"><span>Official YouTube player</span><a className="underline hover:text-amber-200" href={trackURL(track)} target="_blank" rel="noreferrer">Open on YouTube</a></div>
      {state.error && <div className="mt-1 px-1 text-[10px] text-amber-300" role="status">{state.error}</div>}
    </section>
  );
}
