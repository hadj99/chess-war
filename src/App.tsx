import { useCallback, useState } from "react";
import { Chess } from "chess.js";
import { Game, type GameConfig } from "./components/Game";
import { Gallery } from "./components/Gallery";
import { Btn, Guide, Panel, Stage, type Device } from "./components/ui";
import { LEVELS, store, type Color } from "./game/info";
import { sfx } from "./audio";
import type { Engine } from "./three/engine";
import { cn } from "./utils/cn";

type Screen = "device" | "menu" | "game" | "gallery";

const startPosition = () => new Chess().board().flat().filter((p) => p !== null).map((p) => ({ square: p.square, type: p.type, color: p.color }));

export default function App() {
  const [screen, setScreen] = useState<Screen>("device");
  const [device, setDevice] = useState<Device>("pc");
  const [mode, setMode] = useState<"bot" | "local">("bot");
  const [level, setLevel] = useState(() => store.unlocked());
  const [color, setColor] = useState<Color>("w");
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [guide, setGuide] = useState(false);
  const exit = useCallback(() => { setLevel(store.unlocked()); setScreen("menu"); }, []);

  const start = (cfg: GameConfig) => {
    sfx.unlock();
    setConfig(cfg);
    setLevel(cfg.level);
    setGameKey((k) => k + 1);
    setScreen("game");
  };

  if (screen === "game" && config) return <Game key={gameKey} config={config} device={device} onExit={exit} onNext={start} />;
  if (screen === "gallery") return <Gallery device={device} onExit={exit} />;

  const touchLikely = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const unlocked = store.unlocked();

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0b0916] text-amber-50">
      <Stage className="absolute inset-0" options={{ mobile: true, attract: true }} onReady={(e: Engine) => e.setPosition(startPosition())} />
      <div className="absolute inset-0 overflow-y-auto bg-gradient-to-b from-black/70 via-black/30 to-black/75">
        <div className="mx-auto flex min-h-full w-full max-w-lg flex-col items-center justify-center gap-4 p-4">
          <header className="text-center">
            <div className="text-xs font-bold uppercase tracking-[0.5em] text-red-400">♞ Every capture is a battle ♞</div>
            <h1 className="font-title title-glow text-5xl font-black sm:text-6xl">BATTLE CHESS</h1>
          </header>

          {screen === "device" ? (
            <div className="pop w-full">
              <h2 className="mb-3 text-center text-lg font-semibold">How are you playing?</h2>
              <div className="grid grid-cols-2 gap-3">
                {([
                  ["phone", "📱", "Phone", "Big buttons · tap, drag & pinch"],
                  ["pc", "🖥️", "PC", "Side panel · mouse & keyboard · extra glow"],
                ] as const).map(([d, icon, name, desc]) => (
                  <button
                    key={d}
                    onClick={() => { sfx.unlock(); sfx.select(); setDevice(d); setScreen("menu"); }}
                    className={cn(
                      "rounded-2xl border-2 bg-[#14101f]/85 p-5 text-center backdrop-blur transition hover:-translate-y-1 hover:border-amber-300 active:scale-95",
                      (touchLikely ? "phone" : "pc") === d ? "border-amber-300/70" : "border-white/10",
                    )}
                  >
                    <div className="text-6xl">{icon}</div>
                    <div className="font-title mt-2 text-2xl font-bold text-amber-200">{name}</div>
                    <div className="mt-1 text-xs text-stone-300">{desc}</div>
                    {(touchLikely ? "phone" : "pc") === d && <div className="mt-2 text-[10px] font-bold uppercase text-emerald-300">Recommended</div>}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <Panel className="pop w-full p-4">
              <div className="grid grid-cols-2 gap-2">
                <Btn variant={mode === "bot" ? "gold" : "ghost"} className="py-3" onClick={() => setMode("bot")}>🤖 1 vs Bot</Btn>
                <Btn variant={mode === "local" ? "gold" : "ghost"} className="py-3" onClick={() => setMode("local")}>⚔️ 1 vs 1</Btn>
              </div>

              {mode === "bot" ? (
                <>
                  <div className="mt-4 mb-1 text-xs font-bold uppercase tracking-widest text-stone-400">Level (win to unlock the next)</div>
                  <div className="grid grid-cols-4 gap-2">
                    {LEVELS.map((l, i) => {
                      const locked = i + 1 > unlocked;
                      return (
                        <button
                          key={l.name}
                          disabled={locked}
                          onClick={() => setLevel(i + 1)}
                          className={cn("rounded-xl border py-1.5 transition disabled:opacity-35", level === i + 1 ? "border-amber-300 bg-amber-300/20" : "border-white/10 bg-white/5 hover:border-amber-300/50")}
                        >
                          <div className="font-title text-lg font-bold">{locked ? "🔒" : i + 1}</div>
                          <div className="truncate px-1 text-[10px] text-stone-300">{l.name}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 text-center text-xs text-stone-400">{LEVELS[level - 1].name}: {LEVELS[level - 1].desc} · score ×{1 + (level - 1) * 0.25}</div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Btn className={cn(color === "w" && "border-amber-300 bg-amber-300/20")} onClick={() => setColor("w")}>⚪ Play White</Btn>
                    <Btn className={cn(color === "b" && "border-amber-300 bg-amber-300/20")} onClick={() => setColor("b")}>⚫ Play Black</Btn>
                  </div>
                </>
              ) : (
                <p className="mt-4 text-center text-sm text-stone-300">Two players share one {device === "phone" ? "phone" : "screen"}. The board turns to face whoever is moving.</p>
              )}

              <Btn variant="gold" className="font-title mt-4 w-full py-3 text-xl" onClick={() => start({ mode, level, playerColor: mode === "bot" ? color : "w", startScore: 0 })}>
                START BATTLE
              </Btn>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <Btn onClick={() => setScreen("gallery")}>💀 Kill Gallery</Btn>
                <Btn onClick={() => setGuide(true)}>❓ Learn</Btn>
                <Btn onClick={() => setScreen("device")}>{device === "phone" ? "📱 Phone" : "🖥️ PC"}</Btn>
              </div>
              <div className="mt-2 text-center text-xs text-stone-500">High score: {store.highScore()}</div>
            </Panel>
          )}
        </div>
      </div>
      {guide && <Guide device={device} onClose={() => setGuide(false)} />}
    </div>
  );
}
