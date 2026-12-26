import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { PIECES, type PieceType } from "../game/info";
import { Engine, type EngineOptions } from "../three/engine";
import { cn } from "../utils/cn";

export type Device = "pc" | "phone";

export function Btn({ className, variant = "ghost", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "gold" | "ghost" | "danger" }) {
  return (
    <button
      {...p}
      className={cn(
        "rounded-xl border px-3 py-2 text-sm font-semibold transition select-none active:scale-95 disabled:pointer-events-none disabled:opacity-35",
        variant === "gold" && "border-amber-200/60 bg-gradient-to-b from-amber-300 to-amber-600 text-stone-950 shadow-lg shadow-amber-900/40 hover:brightness-110",
        variant === "ghost" && "border-white/10 bg-white/5 text-amber-50 hover:border-amber-300/50 hover:bg-white/10",
        variant === "danger" && "border-red-400/40 bg-red-900/50 text-red-50 hover:bg-red-800/60",
        className,
      )}
    />
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-2xl border border-amber-200/15 bg-[#14101f]/90 p-3 shadow-2xl backdrop-blur-md", className)}>{children}</div>;
}

export function Modal({ children, onClose, className }: { children: ReactNode; onClose?: () => void; className?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className={cn("pop max-h-[92dvh] w-full max-w-md overflow-y-auto", className)} onClick={(e) => e.stopPropagation()}>
        <Panel className="p-5">{children}</Panel>
      </div>
    </div>
  );
}

/** Mounts a three.js engine into a div. */
export function Stage({ options, onReady, className }: { options: EngineOptions; onReady: (e: Engine) => void; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const opts = useRef(options);
  opts.current = options;
  const ready = useRef(onReady);
  ready.current = onReady;
  useEffect(() => {
    const engine = new Engine(host.current!, { ...opts.current, onSquare: opts.current.onSquare && ((s) => opts.current.onSquare?.(s)) });
    ready.current(engine);
    // Stop drawing when the app goes to the background, resume when it comes back.
    const onVisibility = () => engine.setPaused(document.hidden);
    const onBlur = () => engine.setPaused(true);
    const onFocus = () => engine.setPaused(false);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      engine.dispose();
    };
  }, []);
  return <div ref={host} className={cn("overflow-hidden", className)} />;
}

export function BattleBanner({ attacker, victim, finisher, onSkip }: { attacker: PieceType; victim: PieceType; finisher?: boolean; onSkip: () => void }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <div className="bar-top absolute inset-x-0 top-0 h-[9%] bg-black" />
      <div className="bar-bottom absolute inset-x-0 bottom-0 h-[13%] bg-black" />
      <div className="banner absolute inset-x-0 top-[10%] text-center">
        <div className="font-title text-base font-black tracking-wider text-amber-200 drop-shadow-[0_2px_8px_rgba(0,0,0,1)] sm:text-xl lg:text-3xl">
          {finisher ? "CHECKMATE" : `${PIECES[attacker].icon} ${PIECES[attacker].name} ⚔ ${PIECES[victim].name} ${PIECES[victim].icon}`}
        </div>
        <div className="mt-1 text-xs font-bold uppercase tracking-[0.35em] text-red-400 drop-shadow-[0_1px_4px_rgba(0,0,0,1)] sm:text-sm">{PIECES[attacker].attack}</div>
      </div>
      <Btn className="pointer-events-auto absolute bottom-2 right-3" onClick={onSkip}>Skip ⏩</Btn>
    </div>
  );
}

export function Guide({ onClose, device }: { onClose: () => void; device: Device }) {
  return (
    <Modal onClose={onClose} className="max-w-xl">
      <h2 className="font-title text-2xl font-bold text-amber-200">How to play</h2>
      <p className="mt-1 text-sm text-stone-300">
        White moves first. Trap the enemy <b>King</b> so it cannot escape attack (<b>checkmate</b>) to win. When your King is attacked you are in <b>check</b> and must get out of it.
      </p>
      <div className="mt-3 space-y-2">
        {(Object.keys(PIECES) as PieceType[]).map((k) => (
          <div key={k} className="flex gap-3 rounded-xl bg-white/5 p-2">
            <span className="text-3xl text-amber-200">{PIECES[k].icon}</span>
            <div className="text-xs text-stone-300">
              <div className="text-sm font-bold text-amber-50">{PIECES[k].name} <span className="font-normal text-stone-400">· {PIECES[k].points ? `${PIECES[k].points} pts` : "priceless"}</span></div>
              {PIECES[k].how}
              <div className="text-emerald-300/90">Tip: {PIECES[k].tip}</div>
              <div className="text-red-300/90">{PIECES[k].weapon}: {PIECES[k].attack}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-xl bg-white/5 p-3 text-xs text-stone-300">
        <b className="text-amber-200">Colours:</b>
        <span className="ml-1 inline-block h-2.5 w-2.5 rounded-full bg-emerald-400 align-middle" /> you can move there
        · <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-400 align-middle" /> you can capture
        · <span className="inline-block h-2.5 w-2.5 rotate-45 bg-orange-400 align-middle" /> your piece is in danger
        · <span className="inline-block h-2.5 w-2.5 rounded-full bg-purple-400 align-middle" /> hint
        <br />
        {device === "phone" ? (
          <><b className="text-amber-200">Touch:</b> tap a piece, then tap a square · drag to rotate · pinch to zoom</>
        ) : (
          <><b className="text-amber-200">Mouse:</b> click to move · drag to rotate · wheel to zoom<br /><b className="text-amber-200">Keys:</b> arrows move cursor · Enter/Space select · Esc cancel · H hint · U undo · Q/E rotate · +/- zoom · C reset view · V top view · F skip animation · M mute · R restart</>
        )}
      </div>
      <Btn variant="gold" className="mt-4 w-full" onClick={onClose}>Got it</Btn>
    </Modal>
  );
}
