import { BOARD_THEMES, PIECE_SETS, WORLD_THEMES, type BoardThemeId, type PieceSetId, type Theme, type WorldThemeId } from "../game/themes";
import { sfx } from "../audio";
import { cn } from "../utils/cn";

const swatch = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;

/** Board / world / piece style pickers. */
export function ThemePicker({ theme, onChange, compact }: { theme: Theme; onChange: (t: Theme) => void; compact?: boolean }) {
  const pick = (patch: Partial<Theme>) => { sfx.select(); onChange({ ...theme, ...patch }); };
  return (
    <div className={cn("space-y-2", compact && "space-y-1.5")}>
      <div>
        <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-stone-400">Board</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => {
            const b = BOARD_THEMES[id];
            return (
              <button
                key={id}
                onClick={() => pick({ board: id })}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-1.5 py-1 text-[10px] font-semibold transition",
                  theme.board === id ? "border-amber-300 bg-amber-300/15 text-amber-100" : "border-white/10 bg-white/5 text-stone-300",
                )}
              >
                <span className="grid h-4 w-4 shrink-0 grid-cols-2 overflow-hidden rounded-[3px]">
                  <span style={{ background: swatch(b.light) }} />
                  <span style={{ background: swatch(b.dark) }} />
                  <span style={{ background: swatch(b.dark) }} />
                  <span style={{ background: swatch(b.light) }} />
                </span>
                <span className="truncate">{b.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-stone-400">World</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(WORLD_THEMES) as WorldThemeId[]).map((id) => {
            const w = WORLD_THEMES[id];
            return (
              <button
                key={id}
                onClick={() => pick({ world: id })}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-1.5 py-1 text-[10px] font-semibold transition",
                  theme.world === id ? "border-amber-300 bg-amber-300/15 text-amber-100" : "border-white/10 bg-white/5 text-stone-300",
                )}
              >
                <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: `radial-gradient(circle at 30% 30%, ${swatch(w.flame)}, ${swatch(w.bg)})` }} />
                <span className="truncate">{w.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-stone-400">Pieces</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(PIECE_SETS) as PieceSetId[]).map((id) => {
            const s = PIECE_SETS[id];
            return (
              <button
                key={id}
                onClick={() => pick({ pieces: id })}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-1.5 py-1 text-[10px] font-semibold transition",
                  theme.pieces === id ? "border-amber-300 bg-amber-300/15 text-amber-100" : "border-white/10 bg-white/5 text-stone-300",
                )}
              >
                <span className="flex h-4 w-4 shrink-0 overflow-hidden rounded-full border border-white/20">
                  <span className="h-full w-1/2" style={{ background: swatch(s.wBody) }} />
                  <span className="h-full w-1/2" style={{ background: swatch(s.bBody) }} />
                </span>
                <span className="truncate">{s.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
