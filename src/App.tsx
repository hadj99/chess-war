import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import {
  BookOpen, Bot, ChevronRight, Circle, Crown, Globe, GraduationCap, HelpCircle,
  Link2, Plus, Settings as SettingsIcon, Skull, Smartphone, Monitor, Swords, User, Users,
} from "lucide-react";
import { Game, type GameConfig } from "./components/Game";
import { Gallery } from "./components/Gallery";
import { Friends } from "./components/Friends";
import { Settings } from "./components/Settings";
import { AccountScreen, type AccountResult } from "./components/Account";
import { Learn } from "./components/Learn";
import { Tutorial } from "./components/Tutorial";
import { MusicControls, MusicPlayer } from "./components/MusicControls";
import { Btn, Guide, Panel, Stage, type Device } from "./components/ui";
import { LEVELS, store, type Color } from "./game/info";
import { sfx } from "./audio";
import { RoomClient, cleanCode, roomCode, roomLink, savedRoomRole, validCode, type RoomRole, type RoomView } from "./game/room";
import { Social, prettyCode, type SocialView } from "./game/social";
import { loadLook, saveLook, type Look } from "./game/themes";
import { Auth, readSession, writeSession, type Session } from "./game/auth";
import type { Engine } from "./three/engine";
import { cn } from "./utils/cn";

type Screen = "device" | "menu" | "game" | "gallery" | "tutorial" | "friends" | "settings" | "account" | "learn";
export const VERSION = "1.2.1";

const startPosition = () => new Chess().board().flat().filter((p) => p !== null).map((p) => ({ square: p.square, type: p.type, color: p.color }));
const queryCode = () => cleanCode(new URLSearchParams(window.location.search).get("room") || "");
const nativeApp = () => {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  // Fallback for the packaged app: Capacitor serves the bundle from https://localhost.
  return window.location.protocol === "https:" && window.location.hostname === "localhost";
};
/** The installed app is always on a phone, so it never asks. */
const detectDevice = (): Device => {
  if (nativeApp()) return "phone";
  try {
    const saved = localStorage.getItem("bc-device");
    if (saved === "phone" || saved === "pc") return saved;
  } catch { /* ignore */ }
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 820;
  return coarse || small ? "phone" : "pc";
};

export default function App() {
  // In the Android app we already know it is a phone: skip the "PC or phone?" screen.
  const [screen, setScreen] = useState<Screen>(() => (nativeApp() || validCode(queryCode()) ? "menu" : "device"));
  const [device, setDevice] = useState<Device>(detectDevice);
  const [mode, setMode] = useState<"bot" | "local" | "online">(() => (validCode(queryCode()) ? "online" : "bot"));
  const [level, setLevel] = useState(() => store.unlocked());
  const [color, setColor] = useState<Color>("w");
  const [config, setConfig] = useState<GameConfig | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [guide, setGuide] = useState(false);
  const [room, setRoom] = useState<RoomClient | null>(null);
  const [roomView, setRoomView] = useState<RoomView | null>(null);
  const [code, setCode] = useState(queryCode);
  const [roomError, setRoomError] = useState("");
  const [copied, setCopied] = useState(false);
  const [look, setLook] = useState<Look>(loadLook);
  const [spectating, setSpectating] = useState(false);
  const [socialView, setSocialView] = useState<SocialView | null>(null);
  const [session, setSession] = useState<Session | null>(readSession);
  const [noDraw, setNoDraw] = useState(() => store.noDraw());
  const [spoilers, setSpoilers] = useState(() => store.spoilers());
  const roomRef = useRef<RoomClient | null>(null);
  const socialRef = useRef<Social | null>(null);
  const authRef = useRef<Auth | null>(null);
  const menuEngine = useRef<Engine | null>(null);
  const exit = useCallback(() => {
    roomRef.current?.close(); roomRef.current = null; setRoom(null); setRoomView(null); setSpectating(false);
    const url = new URL(window.location.href); if (url.searchParams.has("room")) { url.searchParams.delete("room"); window.history.replaceState(null, "", url); }
    setLevel(store.unlocked()); setScreen("menu");
  }, []);

  const start = (cfg: GameConfig) => {
    sfx.unlock();
    setConfig(cfg);
    setLevel(cfg.level);
    setGameKey((k) => k + 1);
    setScreen("game");
  };

  const openRoom = (role: RoomRole, supplied?: string) => {
    const value = supplied ? cleanCode(supplied) : roomCode();
    if (!validCode(value)) { setRoomError("Enter a six-character room code."); return; }
    roomRef.current?.close();
    const next = new RoomClient(value, role);
    roomRef.current = next; setRoom(next); setRoomView(next.view); setCode(value); setRoomError(""); setCopied(false);
    const url = new URL(window.location.href); url.searchParams.set("room", value); window.history.replaceState(null, "", url);
  };

  useEffect(() => {
    const initial = queryCode();
    if (validCode(initial)) {
      const next = new RoomClient(initial, savedRoomRole(initial) === "host" ? "host" : "guest");
      roomRef.current = next; setRoom(next); setRoomView(next.view);
    }
    return () => { roomRef.current?.close(false); roomRef.current = null; };
  }, []);

  useEffect(() => {
    sfx.preload();
    const unlock = () => sfx.unlock();
    window.addEventListener("pointerdown", unlock, { once: true }); window.addEventListener("keydown", unlock, { once: true });
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);
  useEffect(() => room?.subscribe(setRoomView), [room]);

  // friends / presence / invites share the same public relays as the rooms
  useEffect(() => {
    const social = new Social();
    socialRef.current = social;
    const off = social.subscribe(setSocialView);
    return () => { off(); social.close(); socialRef.current = null; };
  }, []);
  useEffect(() => { socialRef.current?.setRoom(room?.code ?? null); }, [room]);

  // the login service only opens its sockets when it is actually needed
  const ensureAuth = useCallback(() => {
    if (!authRef.current) authRef.current = new Auth();
    return authRef.current;
  }, []);

  // restore a saved login: identity + friend list follow the account
  useEffect(() => {
    const social = socialRef.current;
    if (!social) return;
    if (!session) { setSocialView(social.view); return; }
    let cancelled = false;
    social.attach({ id: session.id, name: session.name, salt: "", hash: "", friends: [], created: Date.now(), updated: Date.now() });
    void (async () => {
      const account = await ensureAuth().load(session.id);
      if (!cancelled && account) social.attach(account);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, session?.name]);

  const changeLook = useCallback((next: Look) => {
    setLook(next); saveLook(next); menuEngine.current?.applyTheme(next);
  }, []);

  const signIn = useCallback(async (name: string, password: string): Promise<AccountResult> => {
    const res = await ensureAuth().login(name, password);
    if (!res.account) return { error: res.error ?? "Could not log in." };
    const s: Session = { id: res.account.id, name: res.account.name };
    writeSession(s); setSession(s);
    socialRef.current?.attach(res.account);
    setScreen("account");
    return {};
  }, [ensureAuth]);

  const register = useCallback(async (name: string, password: string): Promise<AccountResult> => {
    const res = await ensureAuth().register(name, password);
    if (!res.account) return { error: res.error ?? "Could not create the account." };
    const s: Session = { id: res.account.id, name: res.account.name };
    writeSession(s); setSession(s);
    socialRef.current?.attach(res.account);
    setScreen("account");
    return {};
  }, [ensureAuth]);

  const signOut = useCallback(() => {
    writeSession(null);
    setSession(null);
    socialRef.current?.attach(null);
  }, []);

  /** Open a room read-only: watch friends play. */
  const watchRoom = useCallback((code: string) => {
    const value = cleanCode(code);
    if (!validCode(value)) return;
    roomRef.current?.close(false);
    const next = new RoomClient(value, "spectator");
    roomRef.current = next; setRoom(next); setRoomView(next.view);
    setSpectating(true); setMode("online");
    start({ mode: "online", level: 1, playerColor: "w", startScore: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!room || !roomView?.snapshot?.guest || roomView.snapshot.closed || !roomView.guestOnline || !roomView.hostOnline || screen !== "menu") return;
    if (room.role === "guest" && roomView.snapshot.guest !== room.playerId) return;
    start({ mode: "online", level: 1, playerColor: room.role === "host" ? "w" : "b", startScore: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, roomView?.snapshot?.guest, roomView?.guestOnline, roomView?.snapshot?.closed, screen]);

  const copy = async () => {
    if (!room) return;
    const link = roomLink(room.code);
    try { await navigator.clipboard.writeText(link); setCopied(true); }
    catch {
      const input = document.createElement("textarea"); input.value = link; input.style.position = "fixed"; input.style.opacity = "0"; document.body.appendChild(input); input.select();
      const ok = document.execCommand("copy"); input.remove(); setCopied(ok);
    }
  };

  const selectMode = (next: "bot" | "local" | "online") => { if (room && next !== "online") exit(); setMode(next); };

  /** Flip between the big-button phone layout and the side-panel PC layout. */
  const toggleDevice = () => {
    sfx.unlock(); sfx.select();
    setDevice((d) => {
      const next: Device = d === "phone" ? "pc" : "phone";
      try { localStorage.setItem("bc-device", next); } catch { /* ignore */ }
      return next;
    });
  };

  const playerName = socialView?.me.name ?? session?.name ?? "Player";

  if (screen === "game" && config) return <><Game key={gameKey} config={config} device={device} look={look} onExit={exit} onNext={start} room={room ?? undefined} spectator={spectating} playerName={playerName} /><MusicPlayer /></>;
  if (screen === "friends" && socialRef.current && socialView) return <><Friends social={socialRef.current} view={socialView} myRoomCode={room && room.role !== "spectator" ? room.code : null} onWatch={watchRoom} onBack={() => setScreen("menu")} onAccount={() => setScreen("account")} onLearn={() => setScreen("learn")} /><MusicPlayer /></>;
  if (screen === "gallery") return <><Gallery device={device} onExit={exit} /><MusicPlayer /></>;
  if (screen === "tutorial") return <><Tutorial device={device} onExit={() => setScreen("menu")} onPlay={() => start({ mode: "bot", level: 1, playerColor: "w", startScore: 0 })} /><MusicPlayer /></>;
  if (screen === "learn") return <><Learn version={VERSION} onExit={() => setScreen("menu")} /><MusicPlayer /></>;
  if (screen === "account") return <><AccountScreen name={session?.name ?? null} id={session?.id ?? null} onSignIn={signIn} onRegister={register} onSignOut={signOut} onBack={() => setScreen("menu")} onFriends={() => setScreen("friends")} /><MusicPlayer /></>;
  if (screen === "settings") return (
    <>
      <Settings
        look={look} onLook={changeLook} device={device} onDevice={toggleDevice}
        accountName={session?.name ?? null} onAccount={() => setScreen("account")} onFriends={() => setScreen("friends")} onLearn={() => setScreen("learn")}
        onExit={() => setScreen("menu")} noDraw={noDraw} onNoDraw={(v) => { setNoDraw(v); store.setNoDraw(v); }}
        spoilers={spoilers} onSpoilers={(v) => { setSpoilers(v); store.setSpoilers(v); }} version={VERSION}
      />
      <MusicPlayer />
    </>
  );

  const unlocked = store.unlocked();

  return (
    <>
    <div className="relative h-dvh w-full overflow-hidden bg-[#0b0916] text-amber-50">
      {mode !== "online" && <Stage className="absolute inset-0" options={{ mobile: device === "phone", attract: true, theme: look }} onReady={(e: Engine) => { menuEngine.current = e; e.setPosition(startPosition()); e.applyTheme(look); }} />}
      <div className="absolute inset-0 overflow-y-auto bg-gradient-to-b from-black/70 via-black/30 to-black/75">
        <div className="mx-auto flex min-h-full w-full max-w-lg flex-col items-center justify-center gap-4 p-4">
          <header className="w-full text-center">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.45em] text-red-400">
              <Swords size={11} /> Every capture is a battle <Swords size={11} />
            </div>
            <h1 className="font-title title-glow text-5xl font-black sm:text-6xl">BATTLE CHESS</h1>
          </header>

          <button
            onClick={() => { sfx.select(); setScreen("account"); }}
            className="flex w-full items-center gap-2 rounded-2xl border border-amber-200/20 bg-[#14101f]/85 px-3 py-2 backdrop-blur"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full border border-amber-300/40 bg-amber-300/15">
              {session ? <span className="text-sm font-black text-amber-100">{session.name.slice(0, 1).toUpperCase()}</span> : <User size={15} className="text-amber-100" />}
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-sm font-bold text-amber-100">{session ? session.name : "Sign in"}</span>
              <span className="block text-[10px] text-stone-400">{session ? `friend code ${prettyCode(session.id)}` : "create an account — friends everywhere"}</span>
            </span>
            <ChevronRight size={16} className="text-stone-500" />
          </button>

          {screen === "device" ? (
            <div className="pop w-full">
              <h2 className="mb-3 text-center text-lg font-semibold">How are you playing?</h2>
              <div className="grid grid-cols-2 gap-3">
                {([
                  ["phone", Smartphone, "Phone", "Big buttons · tap, drag & pinch"],
                  ["pc", Monitor, "PC", "Side panel · mouse & keyboard"],
                ] as const).map(([d, Icon, name, desc]) => (
                  <button
                    key={d}
                    onClick={() => { sfx.unlock(); sfx.select(); setDevice(d); setScreen("menu"); }}
                    className={cn(
                      "rounded-2xl border-2 bg-[#14101f]/85 p-5 text-center transition hover:-translate-y-1 hover:border-amber-300 active:scale-95",
                      detectDevice() === d ? "border-amber-300/70" : "border-white/10",
                    )}
                  >
                    <Icon size={56} className="mx-auto text-amber-200" strokeWidth={1.4} />
                    <div className="font-title mt-2 text-2xl font-bold text-amber-200">{name}</div>
                    <div className="mt-1 text-xs text-stone-300">{desc}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
          <Panel className="pop w-full p-4">
              <div className="grid grid-cols-3 gap-2">
                <Btn variant={mode === "bot" ? "gold" : "ghost"} className="py-3" onClick={() => selectMode("bot")}>
                  <Bot size={16} className="mb-1 mx-auto" /><span className="block text-xs">vs Bot</span>
                </Btn>
                <Btn variant={mode === "local" ? "gold" : "ghost"} className="py-3" onClick={() => selectMode("local")}>
                  <Swords size={16} className="mb-1 mx-auto" /><span className="block text-xs">1 vs 1</span>
                </Btn>
                <Btn variant={mode === "online" ? "gold" : "ghost"} className="py-3" onClick={() => selectMode("online")}>
                  <Globe size={16} className="mb-1 mx-auto" /><span className="block text-xs">Online</span>
                </Btn>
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
                          <div className="font-title text-lg font-bold">{i + 1}</div>
                          <div className="truncate px-1 text-[10px] text-stone-300">{l.name}</div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 text-center text-xs text-stone-400">{LEVELS[level - 1].name}: {LEVELS[level - 1].desc} · score ×{1 + (level - 1) * 0.25}</div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Btn className={cn(color === "w" && "border-amber-300 bg-amber-300/20")} onClick={() => setColor("w")}>
                      <Circle size={13} className="mr-1 inline fill-white text-white" /> Play White
                    </Btn>
                    <Btn className={cn(color === "b" && "border-amber-300 bg-amber-300/20")} onClick={() => setColor("b")}>
                      <Circle size={13} className="mr-1 inline fill-stone-900 text-stone-300" /> Play Black
                    </Btn>
                  </div>
                </>
              ) : mode === "local" ? (
                <p className="mt-4 text-center text-sm text-stone-300">Two players share one {device === "phone" ? "phone" : "screen"}. The board turns to face whoever is moving.</p>
              ) : room ? (
                <div className="mt-4 text-center">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-400">{room.role === "host" ? "Share this room code" : "Joining room"}</div>
                  <div data-testid="room-code" className="font-title my-2 select-text text-4xl font-black tracking-[0.22em] text-amber-200">{room.code}</div>
                  {room.role === "host" && (
                    <Btn className="w-full" onClick={() => void copy()}>
                      <Link2 size={14} className="mr-1 inline" /> {copied ? "Invite link copied" : "Copy invite link"}
                    </Btn>
                  )}
                  <p className="mt-2 text-sm text-stone-300" aria-live="polite">{roomView?.error || roomError || (roomView?.status === "connected" ? room.role === "host" ? "Waiting for your friend to join…" : "Looking for your friend…" : roomView?.status === "offline" ? "Could not reach the online relays." : "Connecting to the online relays…")}</p>
                  <Btn className="mt-2 w-full" onClick={exit}>Cancel</Btn>
                </div>
              ) : (
                <div className="mt-4">
                  <p className="text-center text-sm text-stone-300">Play a friend on another phone or computer. The host plays White.</p>
                  <Btn variant="gold" className="mt-3 w-full py-2.5" onClick={() => openRoom("host")}>
                    <Plus size={15} className="mr-1 inline" /> Create a room
                  </Btn>
                  <div className="my-3 text-center text-[10px] font-bold uppercase tracking-[0.3em] text-stone-500">or join a friend</div>
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); openRoom("guest", code); }}>
                    <input aria-label="Room code" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-center font-mono text-base uppercase tracking-[0.25em] text-amber-100 outline-none placeholder:tracking-normal placeholder:text-stone-500 focus:border-amber-300" placeholder="6-character code" value={code} maxLength={6} onChange={(e) => { setCode(cleanCode(e.target.value)); setRoomError(""); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
                    <Btn type="submit" disabled={!validCode(code)}>Join</Btn>
                  </form>
                  {roomError && <p className="mt-2 text-center text-xs text-red-300" role="alert">{roomError}</p>}
                </div>
              )}

              <Btn variant="gold" className="font-title mt-3 w-full py-3 text-xl" onClick={() => start({ mode, level, playerColor: mode === "bot" ? color : "w", startScore: 0 })}>
                <Crown size={18} className="mr-1 inline" /> START BATTLE
              </Btn>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Btn onClick={() => { sfx.select(); setScreen("tutorial"); }}><GraduationCap size={16} className="mb-0.5 mx-auto" /><span className="block text-[10px]">Tutorial</span></Btn>
                <Btn onClick={() => { sfx.select(); setScreen("learn"); }}><BookOpen size={16} className="mb-0.5 mx-auto" /><span className="block text-[10px]">Learn</span></Btn>
                <Btn onClick={() => { sfx.select(); setScreen("friends"); }}>
                  <Users size={16} className="mb-0.5 mx-auto" />
                  <span className="block text-[10px]">Friends{(socialView?.invites.length ?? 0) > 0 ? ` (${socialView?.invites.length})` : ""}</span>
                </Btn>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <Btn onClick={() => { sfx.select(); setScreen("gallery"); }}><Skull size={16} className="mb-0.5 mx-auto" /><span className="block text-[10px]">Gallery</span></Btn>
                <Btn onClick={() => { sfx.select(); setScreen("settings"); }}><SettingsIcon size={16} className="mb-0.5 mx-auto" /><span className="block text-[10px]">Settings</span></Btn>
                <Btn onClick={() => setGuide(true)}><HelpCircle size={16} className="mb-0.5 mx-auto" /><span className="block text-[10px]">Guide</span></Btn>
              </div>
              <div className="mt-3"><MusicControls compact /></div>
              <div className="mt-2 text-center text-xs text-stone-500">High score: {store.highScore()}</div>
          </Panel>
          )}
        </div>
      </div>
      {guide && <Guide device={device} onClose={() => setGuide(false)} />}
    </div>
    <MusicPlayer />
    </>
  );
}
