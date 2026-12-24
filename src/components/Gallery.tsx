import { useEffect, useRef, useState } from "react";
import { PIECES, type Color, type PieceType } from "../game/info";
import type { Engine } from "../three/engine";
import { MusicControls } from "./MusicControls";
import { BattleBanner, Btn, Panel, Stage, type Device } from "./ui";
import { cn } from "../utils/cn";

const TYPES = Object.keys(PIECES) as PieceType[];

export function Gallery({ device, onExit }: { device: Device; onExit: () => void }) {
  const engine = useRef<Engine | null>(null);
  const [attacker, setAttacker] = useState<PieceType>("k");
  const [victim, setVictim] = useState<PieceType>("q");
  const [color, setColor] = useState<Color>("w");
  const [fighting, setFighting] = useState(false);
  const busy = useRef(false);
  const phone = device === "phone";

  const setup = (a: PieceType, v: PieceType, c: Color) => {
    engine.current?.setPosition([
      { square: "d3", type: a, color: c },
      { square: "d5", type: v, color: c === "w" ? "b" : "w" },
    ]);
  };

  useEffect(() => {
    if (!busy.current) setup(attacker, victim, color);
  }, [attacker, victim, color]);

  const fight = async () => {
    const e = engine.current;
    if (!e || busy.current) return;
    busy.current = true;
    setup(attacker, victim, color);
    setFighting(true);
    await e.animateMove({ from: "d3", to: "d5", piece: attacker, color, captured: victim, flags: "c" });
    setFighting(false);
    busy.current = false;
  };

  useEffect(() => {
    const h = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onExit();
      if (ev.key.toLowerCase() === "f") engine.current?.skip();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onExit]);

  const picker = (label: string, value: PieceType, set: (t: PieceType) => void) => (
    <div>
      <div className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-400">{label}</div>
      <div className="grid grid-cols-6 gap-1">
        {TYPES.map((t) => (
          <button
            key={t}
            disabled={fighting}
            onClick={() => set(t)}
            title={PIECES[t].name}
            className={cn("rounded-lg border py-1 text-2xl transition disabled:opacity-40", value === t ? "border-amber-300 bg-amber-300/20" : "border-white/10 bg-white/5")}
          >
            {PIECES[t].icon + "\uFE0E"}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className={cn("flex h-dvh w-full bg-[#0b0916] text-amber-50", phone ? "flex-col landscape:flex-row" : "flex-row")}>
      <div className="relative min-h-0 min-w-0 flex-1">
        <Stage
          className="absolute inset-0"
          options={{ mobile: phone }}
          onReady={(e) => {
            engine.current = e;
            e.zoomBy(0.75);
            setup(attacker, victim, color);
          }}
        />
        {fighting && <BattleBanner attacker={attacker} victim={victim} onSkip={() => engine.current?.skip()} />}
      </div>
      <div className={cn("shrink-0 overflow-y-auto p-3", phone ? "landscape:w-72" : "w-80")}>
        <Panel className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-lg font-bold text-amber-200">Kill Gallery</h2>
            <Btn onClick={onExit}>🏠 Menu</Btn>
          </div>
          {picker("Attacker", attacker, setAttacker)}
          {picker("Victim", victim, setVictim)}
          <div className="text-xs text-stone-300">
            <div>⚔ <b>{PIECES[attacker].weapon}</b>: {PIECES[attacker].attack}</div>
            <div>💀 <b>{PIECES[victim].name}</b>: {PIECES[victim].death}</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Btn disabled={fighting} onClick={() => setColor(color === "w" ? "b" : "w")}>{color === "w" ? "⚪ White" : "⚫ Black"} attacks</Btn>
            <Btn variant="gold" disabled={fighting} onClick={() => void fight()}>⚔ FIGHT!</Btn>
          </div>
          <MusicControls compact />
        </Panel>
      </div>
    </div>
  );
}
