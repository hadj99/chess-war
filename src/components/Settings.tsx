import { ArrowLeft, BookOpen, ChevronRight, Eye, EyeOff, LogIn, Monitor, Smartphone, User, Users, Volume2 } from "lucide-react";
import { Btn, Panel, type Device } from "./ui";
import { LookPicker } from "./LookPicker";
import { MusicControls } from "./MusicControls";
import type { Look } from "../game/themes";
import { sfx } from "../audio";
import { cn } from "../utils/cn";

export function Settings({
  look, onLook, device, onDevice, accountName, onAccount, onFriends, onLearn, onExit, noDraw, onNoDraw, spoilers, onSpoilers, version,
}: {
  look: Look;
  onLook: (l: Look) => void;
  device: Device;
  onDevice: () => void;
  accountName: string | null;
  onAccount: () => void;
  onFriends: () => void;
  onLearn: () => void;
  onExit: () => void;
  noDraw: boolean;
  onNoDraw: (v: boolean) => void;
  spoilers: boolean;
  onSpoilers: (v: boolean) => void;
  version: string;
}) {
  return (
    <div className="relative h-dvh w-full overflow-y-auto bg-[#0b0916] text-amber-50">
      <div className="mx-auto w-full max-w-lg p-4 pb-10">
        <header className="mb-3 flex items-center gap-2">
          <button onClick={onExit} aria-label="Back to menu" className="rounded-lg border border-white/10 bg-white/5 p-2 active:scale-95">
            <ArrowLeft size={18} />
          </button>
          <h1 className="font-title text-2xl font-black text-amber-200">Settings</h1>
          <span className="ml-auto text-[10px] uppercase tracking-[0.25em] text-stone-500">v{version}</span>
        </header>

        <div className="space-y-3">
          <Panel className="space-y-2">
            <button onClick={() => { sfx.select(); onAccount(); }} className="flex w-full items-center gap-2 text-left">
              <span className="grid h-9 w-9 place-items-center rounded-full border border-amber-300/40 bg-amber-300/15">
                <User size={16} className="text-amber-100" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-amber-100">{accountName ?? "Playing as a guest"}</span>
                <span className="block text-[11px] text-stone-400">{accountName ? "account · tap to manage" : "sign in to keep your friends everywhere"}</span>
              </span>
              {accountName ? <ChevronRight size={16} className="text-stone-500" /> : <LogIn size={16} className="text-amber-200" />}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <Btn onClick={() => { sfx.select(); onFriends(); }}><Users size={14} className="mr-1 inline" /> Friends</Btn>
              <Btn onClick={() => { sfx.select(); onLearn(); }}><BookOpen size={14} className="mr-1 inline" /> Learn &amp; about</Btn>
            </div>
          </Panel>

          <Panel className="space-y-2">
            <h2 className="text-xs font-black uppercase tracking-[0.25em] text-stone-400">How the game looks</h2>
            <LookPicker look={look} onChange={onLook} />
          </Panel>

          <Panel className="space-y-2">
            <h2 className="text-xs font-black uppercase tracking-[0.25em] text-stone-400">Rules &amp; help</h2>
            <Toggle
              on={noDraw}
              icon={noDraw ? <Eye size={15} /> : <EyeOff size={15} />}
              label="No draws"
              hint="Stalemate and the 50-move rule cannot end a game — fight to the last piece."
              onClick={() => { sfx.select(); onNoDraw(!noDraw); }}
            />
            <Toggle
              on={spoilers}
              icon={spoilers ? <Eye size={15} /> : <EyeOff size={15} />}
              label="Check warnings"
              hint="Off hides the CHECK banner, the check sound and the danger warnings."
              onClick={() => { sfx.select(); onSpoilers(!spoilers); }}
            />
          </Panel>

          <Panel className="space-y-2">
            <h2 className="text-xs font-black uppercase tracking-[0.25em] text-stone-400">Controls</h2>
            <Toggle
              on={device === "phone"}
              icon={device === "phone" ? <Smartphone size={15} /> : <Monitor size={15} />}
              label={device === "phone" ? "Phone layout" : "PC layout"}
              hint={device === "phone" ? "Big buttons, tap to move, drag to rotate." : "Side panel, mouse and keyboard shortcuts."}
              onClick={onDevice}
            />
            <div className="rounded-xl border border-white/10 bg-white/5 p-2">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-stone-400"><Volume2 size={13} /> Music</div>
              <MusicControls compact />
            </div>
          </Panel>

          <p className="text-center text-[10px] leading-relaxed text-stone-600">
            Battle Chess 3D · every capture is a fight
          </p>
        </div>
      </div>
    </div>
  );
}

function Toggle({ on, icon, label, hint, onClick }: { on: boolean; icon: React.ReactNode; label: string; hint: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-start gap-2 rounded-xl border border-white/10 bg-white/5 p-2 text-left">
      <span className="mt-0.5 text-amber-200">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold text-amber-100">{label}</span>
        <span className="block text-[11px] leading-tight text-stone-400">{hint}</span>
      </span>
      <span className={cn("mt-0.5 h-5 w-9 shrink-0 rounded-full border p-0.5 transition", on ? "border-emerald-300/60 bg-emerald-400/30" : "border-white/15 bg-black/40")}>
        <span className={cn("block h-3.5 w-3.5 rounded-full bg-white transition-transform", on && "translate-x-4")} />
      </span>
    </button>
  );
}
