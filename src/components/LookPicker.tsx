import { BOARDS, PIECE_SETS, WORLDS, type BoardId, type Look, type PieceSetId, type WorldId } from "../game/themes";
import { sfx } from "../audio";
import { cn } from "../utils/cn";

const swatch = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;

/** Picks the world, the board and the piece design. Lives in Settings only. */
export function LookPicker({ look, onChange }: { look: Look; onChange: (l: Look) => void }) {
  const pick = (patch: Partial<Look>) => { sfx.select(); onChange({ ...look, ...patch }); };

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <h3 className="text-xs font-black uppercase tracking-[0.25em] text-stone-400">World</h3>
          <span className="text-[10px] text-stone-500">where you play</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(WORLDS) as WorldId[]).map((id) => {
            const w = WORLDS[id];
            const on = look.world === id;
            return (
              <button
                key={id}
                onClick={() => pick({ world: id })}
                className={cn(
                  "flex items-start gap-2 rounded-xl border p-2 text-left transition",
                  on ? "border-amber-300 bg-amber-300/15" : "border-white/10 bg-white/5 hover:border-amber-300/40",
                )}
              >
                <span
                  className="mt-0.5 h-7 w-7 shrink-0 rounded-lg border border-white/15"
                  style={{ background: `radial-gradient(circle at 30% 25%, ${swatch(w.sun)}, ${swatch(w.bg)} 75%)` }}
                />
                <span className="min-w-0">
                  <span className={cn("block truncate text-[11px] font-bold", on ? "text-amber-100" : "text-stone-200")}>{w.name}</span>
                  <span className="block text-[10px] leading-tight text-stone-400">{w.blurb}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <h3 className="text-xs font-black uppercase tracking-[0.25em] text-stone-400">Board</h3>
          <span className="text-[10px] text-stone-500">the squares</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(BOARDS) as BoardId[]).map((id) => {
            const b = BOARDS[id];
            const on = look.board === id;
            return (
              <button
                key={id}
                onClick={() => pick({ board: id })}
                className={cn(
                  "flex items-center gap-2 rounded-xl border p-2 text-left transition",
                  on ? "border-amber-300 bg-amber-300/15" : "border-white/10 bg-white/5 hover:border-amber-300/40",
                )}
              >
                <span className="grid h-7 w-7 shrink-0 grid-cols-2 overflow-hidden rounded-md border border-white/15">
                  <span style={{ background: swatch(b.light) }} />
                  <span style={{ background: swatch(b.dark) }} />
                  <span style={{ background: swatch(b.dark) }} />
                  <span style={{ background: swatch(b.light) }} />
                </span>
                <span className={cn("truncate text-[11px] font-bold", on ? "text-amber-100" : "text-stone-200")}>{b.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <h3 className="text-xs font-black uppercase tracking-[0.25em] text-stone-400">Pieces</h3>
          <span className="text-[10px] text-stone-500">12 designs</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(PIECE_SETS) as PieceSetId[]).map((id) => {
            const s = PIECE_SETS[id];
            const on = look.pieces === id;
            return (
              <button
                key={id}
                onClick={() => pick({ pieces: id })}
                className={cn(
                  "flex items-center gap-2 rounded-xl border p-2 text-left transition",
                  on ? "border-amber-300 bg-amber-300/15" : "border-white/10 bg-white/5 hover:border-amber-300/40",
                )}
              >
                <span className="flex h-7 w-7 shrink-0 overflow-hidden rounded-full border border-white/20">
                  <span className="h-full w-1/2" style={{ background: swatch(s.wBody) }} />
                  <span className="h-full w-1/2" style={{ background: swatch(s.bBody) }} />
                </span>
                <span className="min-w-0">
                  <span className={cn("block truncate text-[11px] font-bold", on ? "text-amber-100" : "text-stone-200")}>{s.name}</span>
                  <span className="block text-[10px] capitalize text-stone-400">{s.style}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
