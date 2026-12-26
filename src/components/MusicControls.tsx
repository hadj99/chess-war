import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { addCustomTrack, allTracks, getTrack, isCustom, removeCustomTrack, soundtrack, trackURL } from "../music";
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
        {allTracks().map((item) => <option key={item.id} value={item.id}>{isCustom(item.id) ? "▶ " : ""}{item.title}</option>)}
      </select>
      <MyMusicLink />
      <div className={cn("mt-1 flex flex-wrap items-center gap-x-1 text-[10px] leading-snug", state.status === "error" || state.status === "blocked" ? "text-amber-300" : "text-stone-400")}>
        <span aria-live="polite">{status}</span>
        <span aria-hidden="true">·</span>
        <a className="underline hover:text-amber-200" href={trackURL(track)} target="_blank" rel="noreferrer">YouTube</a>
      </div>
    </section>
  );
}

/** Paste any YouTube link and it becomes a selectable track. */
function MyMusicLink() {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const tracks = allTracks().filter((t) => isCustom(t.id));

  const add = () => {
    const res = addCustomTrack(url, title || "My track");
    if (!res.ok) { setError(res.error ?? "Could not add that link."); return; }
    setError(""); setSaved("Added! Pick it in the list above."); setUrl(""); setTitle("");
    if (res.id) soundtrack.select(res.id);
  };

  return (
    <div className="mt-1.5">
      <button type="button" onClick={() => setOpen((v) => !v)} className="text-[10px] font-bold text-amber-200/90 underline hover:text-amber-100">
        {open ? "− Hide my music" : "＋ Add my own YouTube song"}
      </button>
      {open && (
        <div className="mt-1 space-y-1">
          <input
            aria-label="YouTube link"
            value={url}
            onChange={(e) => { setUrl(e.target.value); setError(""); setSaved(""); }}
            placeholder="https://youtu.be/..."
            className="w-full rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-[11px] text-amber-50 outline-none placeholder:text-stone-500 focus:border-amber-300"
          />
          <div className="flex gap-1">
            <input
              aria-label="Song title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Name (optional)"
              className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-[11px] text-amber-50 outline-none placeholder:text-stone-500 focus:border-amber-300"
            />
            <button type="button" onClick={add} className="rounded-lg border border-amber-300/60 bg-amber-300/20 px-2 py-1 text-[11px] font-bold text-amber-100">Add</button>
          </div>
          {error && <div className="text-[10px] text-red-300" role="alert">{error}</div>}
          {saved && <div className="text-[10px] text-emerald-300">{saved}</div>}
          {tracks.length > 0 && (
            <ul className="space-y-0.5">
              {tracks.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 text-[10px] text-stone-400">
                  <span className="truncate">▶ {t.title}</span>
                  <button type="button" onClick={() => { removeCustomTrack(t.id); setSaved("Removed."); }} className="shrink-0 text-red-300/80 hover:text-red-200">remove</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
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
