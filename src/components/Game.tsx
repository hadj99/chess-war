import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import BotWorker from "../game/ai.worker?worker&inline";
import { BOT_LEVELS, findBestMove, type LevelConfig } from "../game/ai";
import { LEVELS, PIECES, store, type Color, type PieceType } from "../game/info";
import { sfx } from "../audio";
import { roomLink, type RoomClient, type RoomView } from "../game/room";
import type { Engine, Highlights, Placement } from "../three/engine";
import { MusicControls } from "./MusicControls";
import { BattleBanner, Btn, Guide, Modal, Panel, Stage, type Device } from "./ui";
import {
  ArrowRight, Ban, Circle, Eye, Film, GraduationCap, Handshake, HelpCircle, Home, Lightbulb,
  Link2, Menu as MenuIcon, MessageCircle, Move3d, RotateCcw, RotateCw, Skull, Target, TriangleAlert,
  Trophy, Undo2, Volume2, VolumeX, X,
} from "lucide-react";
import type { Look } from "../game/themes";
import { cn } from "../utils/cn";

export type GameConfig = { mode: "bot" | "local" | "online"; level: number; playerColor: Color; startScore: number };
type Scores = Record<Color, number>;
type Over = { title: string; sub: string; won: boolean; bonus: number };

const placements = (c: Chess): Placement[] =>
  c.board().flat().filter((p) => p !== null).map((p) => ({ square: p.square, type: p.type, color: p.color }));
const colorName = (c: Color) => (c === "w" ? "White" : "Black");
const other = (c: Color): Color => (c === "w" ? "b" : "w");
const findKing = (c: Chess, color: Color) => c.board().flat().find((p) => p?.type === "k" && p.color === color)!.square;

/** Pieces of `color` that can be taken for free or by something cheaper. */
function threatenedPieces(c: Chess, color: Color) {
  return placements(c)
    .filter((p) => p.color === color && p.type !== "k")
    .filter((p) => {
      const sq = p.square as Square;
      const atk = c.attackers(sq, other(color));
      if (!atk.length) return false;
      const cheapest = Math.min(...atk.map((a) => PIECES[c.get(a)!.type].points || 10000));
      return !c.attackers(sq, color).length || cheapest < PIECES[p.type].points;
    })
    .map((p) => p.square);
}

export function Game({ config, device, look, onExit, onNext, room, spectator, playerName }: {
  config: GameConfig;
  device: Device;
  look: Look;
  onExit: () => void;
  onNext: (cfg: GameConfig) => void;
  room?: RoomClient;
  spectator?: boolean;
  playerName?: string;
}) {
  const { mode, level, playerColor, startScore } = config;
  const bot = mode === "bot";
  const online = mode === "online";
  const phone = device === "phone";
  const watching = !!spectator;
  const chess = useRef(new Chess()).current;
  const engine = useRef<Engine | null>(null);
  const worker = useRef<Worker | null>(null);
  const reqId = useRef(0);
  const busyRef = useRef(false);
  const scoreStack = useRef<Scores[]>([]);

  const initialScores = (): Scores => ({ w: playerColor === "w" || !bot ? startScore : 0, b: bot && playerColor === "b" ? startScore : 0 });
  const [scores, setScores] = useState<Scores>(initialScores);
  const [version, setVersion] = useState(0);
  const [ready, setReady] = useState(0);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hint, setHint] = useState<{ from: string; to: string } | null>(null);
  const [hinting, setHinting] = useState(false);
  const [banner, setBanner] = useState<{ a: PieceType; v: PieceType; finisher?: boolean } | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null);
  const [over, setOver] = useState<Over | null>(null);
  const [showOver, setShowOver] = useState(false);
  const [guide, setGuide] = useState(false);
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(true);
  const [muted, setMuted] = useState(sfx.isMuted);
  const [spoilers, setSpoilers] = useState(store.spoilers);
  const [cinematic, setCinematic] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [roomView, setRoomView] = useState<RoomView | null>(() => room?.view ?? null);
  const [pending, setPending] = useState(false);
  const [noDraw, setNoDraw] = useState(store.noDraw);
  const [chatOpen, setChatOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const generation = useRef(room?.view.snapshot?.generation ?? 0);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const turn = chess.turn() as Color;
  const myTurn = mode === "local" || turn === playerColor;
  const connected = watching ? !!roomView?.snapshot : !online || (!!roomView?.hostOnline && !!roomView?.guestOnline && !roomView.snapshot?.closed);
  const canAct = !watching && !busy && !over && myTurn && !promo && connected && !pending;
  const viewColor: Color = bot || online ? playerColor : autoRotate ? turn : "w";
  const multiplier = bot ? 1 + (level - 1) * 0.25 : 1;
  const myScore = scores[playerColor];
  // Threats only change when the board does (version), not on every tap — keeps
  // the phone from recomputing a full attack map while you drag across the board.
  const threatened = useMemo(
    () => (help && spoilers && myTurn && !over && !busy ? threatenedPieces(chess, turn) : []),
    [version, help, spoilers, myTurn, over, busy, turn, chess],
  );

  useEffect(() => {
    // Web Workers can be unavailable in some WebViews (e.g. older Android).
    // Fall back to computing on the main thread in `ask` if this fails.
    try {
      worker.current = new BotWorker();
    } catch {
      worker.current = null;
    }
    return () => worker.current?.terminate();
  }, []);

  useEffect(() => { engine.current?.applyTheme(look); }, [look]);
  useEffect(() => { if (online) return; if (bot) store.setHighScore(myScore); else store.setHighScore(Math.max(scores.w, scores.b)); }, [bot, online, myScore, scores]);
  useEffect(() => room?.subscribe(setRoomView), [room]);
  useEffect(() => {
    if (!pending || !online) return;
    const timer = setTimeout(() => setPending(false), 7500);
    return () => clearTimeout(timer);
  }, [pending, online]);
  useEffect(() => { if (roomView?.error) setPending(false); }, [roomView?.error]);

  const ask = useCallback(async (fen: string, cfg: LevelConfig) => {
    const w = worker.current;
    if (!w) {
      // Main-thread fallback (same engine, just without the worker).
      await new Promise((r) => setTimeout(r, 30));
      return findBestMove(fen, cfg);
    }
    return new Promise<{ from: string; to: string; promotion?: string } | null>((resolve) => {
      const id = ++reqId.current;
      const on = (e: MessageEvent) => {
        if (e.data.id !== id) return;
        w.removeEventListener("message", on);
        resolve(e.data.move);
      };
      w.addEventListener("message", on);
      w.postMessage({ id, fen, cfg });
    });
  }, []);

  const setBusyBoth = (b: boolean) => { busyRef.current = b; setBusy(b); };

  /** Stalemate with no draws on: hand the move to the other side. */
  const passTurn = () => {
    const parts = chess.fen().split(" ");
    parts[1] = parts[1] === "w" ? "b" : "w";
    parts[3] = "-";
    try { chess.load(parts.join(" ")); } catch { /* ignore */ }
    engine.current?.setPosition(placements(chess));
    setVersion((v) => v + 1);
  };

  const play = async (from: string, to: string, promotion?: string) => {
    const e = engine.current;
    if (!e || busyRef.current) return;
    let res;
    try { res = chess.move({ from, to, promotion }); } catch { return; }
    setBusyBoth(true);
    setSelected(null);
    setHint(null);
    setVersion((v) => v + 1);
    scoreStack.current.push(scores);
    if (res.captured) setBanner({ a: res.piece, v: res.captured });
    await e.animateMove({ from: res.from, to: res.to, piece: res.piece, color: res.color, captured: res.captured, promotion: res.promotion, flags: res.flags });
    setBanner(null);

    const mover = res.color as Color;
    const counts = !bot || mover === playerColor;
    let gain = 0;
    if (res.captured) gain += PIECES[res.captured].points;
    if (res.promotion) gain += 200;
    if (chess.isCheck()) gain += 50;

    if (chess.isCheckmate()) {
      const loser = other(mover);
      const king = findKing(chess, loser);
      const attacker = chess.attackers(king, mover)[0];
      if (attacker) {
        setBanner({ a: chess.get(attacker)!.type, v: "k", finisher: true });
        await e.execute(attacker, king);
        setBanner(null);
      }
      const won = mode === "local" || mover === playerColor;
      const bonus = won ? Math.round((1000 + Math.max(0, 60 - chess.moveNumber()) * 20) * multiplier) : 0;
      gain += bonus;
      if (won) { sfx.fanfare(); if (bot) store.unlock(level + 1); } else sfx.lose();
      setOver({
        title: mode === "local" ? `${colorName(mover)} wins!` : won ? "Victory!" : "Defeat",
        sub: won ? "Checkmate. The enemy King has fallen." : "Your King was executed. Try again!",
        won, bonus,
      });
      setTimeout(() => setShowOver(true), 700);
    } else if (chess.isDraw() && !noDraw) {
      const why = chess.isStalemate() ? "Stalemate" : chess.isThreefoldRepetition() ? "Threefold repetition" : chess.isInsufficientMaterial() ? "Not enough material" : "50-move rule";
      setOver({ title: "Draw", sub: why, won: false, bonus: 0 });
      setShowOver(true);
    } else if (noDraw && chess.isStalemate()) {
      // No draws: the side that cannot move loses the turn. Offline we simply
      // hand the move over; online the position has to end decisively.
      const stuck = chess.turn() as Color;
      const army = placements(chess).filter((p) => p.color === stuck && p.type !== "k").length;
      if (army > 0 && !online) {
        passTurn();
      } else {
        const winner = other(stuck);
        setOver({
          title: mode === "local" ? `${colorName(winner)} wins!` : winner === playerColor ? "Victory!" : "Defeat",
          sub: army === 0 ? "No moves left — the lone King is finished." : "No moves left — the trapped side loses.",
          won: mode === "local" || winner === playerColor,
          bonus: 0,
        });
        setShowOver(true);
      }
    } else {
      if (chess.isCheck() && spoilers) sfx.check();
      if (mode === "local" && autoRotateRef.current) e.setSide(chess.turn() as Color);
    }
    if (counts && gain) setScores((s) => ({ ...s, [mover]: s[mover] + Math.round(gain * (res.captured || res.promotion ? multiplier : 1)) }));
    setBusyBoth(false);
    setVersion((v) => v + 1);
  };
  const playRef = useRef(play);
  playRef.current = play;

  useEffect(() => {
    if (!room || !ready || busyRef.current || !roomView?.snapshot || roomView.snapshot.closed) return;
    const state = roomView.snapshot;
    if (generation.current !== state.generation) {
      generation.current = state.generation;
      chess.reset(); scoreStack.current = []; setScores({ w: 0, b: 0 }); setOver(null); setShowOver(false); setSelected(null); setHint(null); setBanner(null); setPending(false);
      engine.current?.setPosition(placements(chess)); setVersion((v) => v + 1); return;
    }
    const history = chess.history().length;
    if (state.moves.length <= history) return;
    if (pending) setPending(false);
    const next = state.moves[history];
    void playRef.current(next.from, next.to, next.promotion);
  }, [room, roomView?.snapshot, ready, busy, pending, chess]);

  // bot turn
  useEffect(() => {
    if (!bot || busy || over || !ready || chess.turn() === playerColor) return;
    let cancelled = false;
    const delay = new Promise((r) => setTimeout(r, version === 0 ? 1600 : 600));
    void Promise.all([ask(chess.fen(), BOT_LEVELS[level - 1]), delay]).then(([m]) => {
      if (!cancelled && m) void playRef.current(m.from, m.to, m.promotion);
    });
    return () => { cancelled = true; };
  }, [version, busy, over, ready, bot, playerColor, level, ask, chess]);

  const click = (sq: string) => {
    if (!canAct || busyRef.current) return;
    setCursor((c) => (c ? sq : null));
    if (selected) {
      const moves = chess.moves({ square: selected as Square, verbose: true }).filter((m) => m.to === sq);
      if (moves.length) {
        if (moves[0].promotion) setPromo({ from: selected, to: sq });
        else if (online) { setPending(true); setSelected(null); room?.move({ from: selected, to: sq }); }
        else void play(selected, sq);
        return;
      }
    }
    const p = chess.get(sq as Square);
    if (p && p.color === turn && sq !== selected) { setSelected(sq); sfx.select(); }
    else setSelected(null);
  };

  const askHint = async () => {
    if (!canAct || hinting || online) return;
    setHinting(true);
    const fen = chess.fen();
    const m = await ask(fen, BOT_LEVELS[5]);
    setHinting(false);
    if (m && chess.fen() === fen) { setHint(m); setSelected(null); }
  };

  const reload = () => {
    engine.current?.setPosition(placements(chess));
    setSelected(null);
    setHint(null);
    setOver(null);
    setShowOver(false);
    setVersion((v) => v + 1);
  };

  const canUndo = !online && !busy && !promo && (myTurn || !!over) && chess.history({ verbose: true }).some((m) => !bot || m.color === playerColor);
  const undo = () => {
    if (!canUndo) return;
    let s: Scores | undefined;
    do { chess.undo(); s = scoreStack.current.pop(); } while (bot && chess.turn() !== playerColor && chess.history().length);
    if (s) setScores(s);
    reload();
    if (mode === "local" && autoRotate) engine.current?.setSide(chess.turn() as Color);
  };

  const restart = () => { if (online) { if (room?.role === "host" || over) room?.reset(); } else onNext({ ...config }); };
  const promote = (t: string) => { if (!promo) return; const move = promo; setPromo(null); if (online) { setPending(true); room?.move({ ...move, promotion: t }); } else void play(move.from, move.to, t); };

  const toggleMute = () => { sfx.setMuted(!muted); setMuted(!muted); };

  const sendChat = () => {
    const text = draft.trim();
    if (!text || !room) return;
    room.say(text, playerName ?? "Player");
    setDraft("");
  };

  const onKey = (ev: KeyboardEvent) => {
    const k = ev.key.toLowerCase();
    const e = engine.current;
    if (!e || ev.ctrlKey || ev.metaKey) return;
    if (promo) {
      if ("qrbn".includes(k) && k.length === 1) promote(k);
      if (k === "escape") setPromo(null);
      return;
    }
    if (guide || menu || showOver) {
      if (k === "escape") { setGuide(false); setMenu(false); setShowOver(false); }
      return;
    }
    const arrows: Record<string, "up" | "down" | "left" | "right"> = { arrowup: "up", arrowdown: "down", arrowleft: "left", arrowright: "right" };
    if (arrows[k]) {
      ev.preventDefault();
      setCursor((c) => (c ? e.step(c, arrows[k]) : viewColor === "w" ? "e2" : "e7"));
    } else if (k === "enter" || k === " ") {
      ev.preventDefault();
      if (cursor) click(cursor);
    } else if (k === "escape") { if (selected || hint) { setSelected(null); setHint(null); } else setMenu(true); }
    else if (k === "h") void askHint();
    else if (k === "u") undo();
    else if (k === "c") e.resetView(viewColor);
    else if (k === "v") e.toggleTop();
    else if (k === "f") e.skip();
    else if (k === "m") toggleMute();
    else if (k === "r") restart();
    else if (k === "q") e.rotateBy(-Math.PI / 8);
    else if (k === "e") e.rotateBy(Math.PI / 8);
    else if (k === "+" || k === "=") e.zoomBy(0.9);
    else if (k === "-") e.zoomBy(1.1);
  };
  const keyRef = useRef(onKey);
  keyRef.current = onKey;
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  // board highlights
  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    const hist = chess.history({ verbose: true });
    const last = hist[hist.length - 1];
    const h: Highlights = { cursor: busy ? null : cursor };
    if (!busy) {
      h.last = last && !over ? { from: last.from, to: last.to } : null;
      h.check = spoilers && chess.isCheck() && !over ? findKing(chess, turn) : null;
      h.selected = selected;
      h.hint = hint;
      if (help && myTurn && !over) h.threatened = threatened;
      if (selected && help) {
        const ms = chess.moves({ square: selected as Square, verbose: true });
        h.moves = ms.filter((m) => !m.captured).map((m) => m.to);
        h.captures = ms.filter((m) => m.captured).map((m) => m.to);
      }
    }
    e.setHighlights(h);
  }, [chess, version, ready, busy, selected, cursor, hint, help, over, myTurn, turn, threatened, spoilers]);

  const onReady = (e: Engine) => {
    engine.current = e;
    e.applyTheme(look);
    e.cinematic = cinematic;
    e.setPosition(placements(chess));
    e.setSide(viewColor);
    if (!online) e.intro();
    setReady((r) => r + 1);
  };

  // ---------- coach text ----------
  const coachSq = selected ?? cursor;
  const coachPiece = coachSq ? chess.get(coachSq as Square) : undefined;
  let coach: { title: string; text: string };
  if (over) coach = { title: over.title, text: over.sub };
  else if (busy) coach = banner ? { title: "Battle!", text: `${PIECES[banner.a].weapon} vs ${PIECES[banner.v].name}` } : { title: "Moving…", text: "" };
  else if (online && !connected) coach = { title: roomView?.snapshot?.closed ? "Host left the room" : "Connection interrupted", text: roomView?.error || "Waiting for your friend to reconnect. Keep this screen open." };
  else if (pending) coach = { title: "Sending move…", text: "Waiting for the room to confirm it." };
  else if (!myTurn) coach = bot ? { title: `${LEVELS[level - 1].name} is thinking…`, text: "Watch which of your pieces it attacks." } : { title: "Friend’s turn", text: "Watch their move, then plan your next attack." };
  else if (coachPiece) coach = { title: `${PIECES[coachPiece.type].icon} ${PIECES[coachPiece.type].name}${selected ? ` on ${selected}` : ""}`, text: `${PIECES[coachPiece.type].how} ${selected && !chess.moves({ square: selected as Square }).length ? "It has no legal moves right now." : ""}` };
  else if (hint) coach = { title: "Hint", text: `Try moving ${PIECES[chess.get(hint.from as Square)?.type ?? "p"].name} from ${hint.from} to ${hint.to}.` };
  else if (spoilers && chess.isCheck()) coach = { title: "Check!", text: "Your King is attacked. Move it, block the attack, or capture the attacker." };
  else if (threatened.length) coach = { title: "Danger!", text: "Pieces with an orange diamond can be taken. Move or defend them." };
  else coach = { title: "Your move", text: chess.history().length < 8 ? "Fight for the center and bring out Knights and Bishops." : "Tap a piece to see where it can go. Look for red targets!" };

  const captured = (by: Color) => chess.history({ verbose: true }).filter((m) => m.captured && m.color === by).map((m) => PIECES[m.captured!].icon + "\uFE0E");

  const playerCard = (c: Color) => (
    <div className={cn("flex-1 rounded-xl border px-3 py-1.5 transition", turn === c && !over ? "border-amber-300 bg-amber-300/15 shadow-[0_0_18px_rgba(252,211,77,0.25)]" : "border-white/10 bg-white/5")}>
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span className="truncate"><Circle size={11} className={cn("inline", c === "w" ? "fill-white text-white" : "fill-stone-900 text-stone-300")} /> {bot ? (c === playerColor ? "You" : LEVELS[level - 1].name) : online ? (c === playerColor ? "You" : "Friend") : colorName(c)}</span>
        <span className="font-title text-base text-amber-200">{bot && c !== playerColor ? "—" : scores[c]}</span>
      </div>
      <div className="h-5 truncate text-sm leading-5 text-stone-300">{captured(c).join("")}</div>
    </div>
  );

  const title = (
    <div className="min-w-0">
      <div className="font-title truncate text-sm font-black tracking-wide text-amber-200 sm:text-lg">{bot ? `Level ${level} · ${LEVELS[level - 1].name}` : online ? "Online Duel" : "1 vs 1 Duel"}</div>
      <div className="text-[11px] text-stone-400">{online ? `Room ${room?.code ?? ""} · ${connected ? "Connected" : "Reconnecting"}` : `Best score ${store.highScore()}`}</div>
    </div>
  );

  const stage = (
    <div className="relative min-h-0 min-w-0 flex-1">
      <Stage className="absolute inset-0" options={{ mobile: phone, onSquare: click }} onReady={onReady} />
      <span className="sr-only" aria-live="polite" data-testid="move-history">{chess.history().join(" ")}</span>
      {banner && <BattleBanner attacker={banner.a} victim={banner.v} finisher={banner.finisher} onSkip={() => engine.current?.skip()} />}
      {spoilers && !banner && !busy && chess.isCheck() && !over && <div className="pulse-check font-title pointer-events-none absolute inset-x-0 top-3 text-center text-2xl font-black text-red-400">CHECK!</div>}
      {watching && (
        <div className="pointer-events-none absolute left-2 top-2 z-20 rounded-lg border border-cyan-300/40 bg-black/70 px-2 py-1 text-[11px] font-bold text-cyan-200">
          <Eye size={12} className="mr-1 inline" /> Watching {room?.code ?? ""}
        </div>
      )}
      {online && room && (
        <div className="absolute inset-x-2 bottom-2 z-30 flex flex-col items-end gap-1">
          {chatOpen && (
            <div className="w-full rounded-xl border border-amber-200/25 bg-[#14101f]/95 p-2 shadow-2xl">
              <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-stone-400">
                <span className="flex items-center gap-1"><MessageCircle size={11} /> Room chat</span>
                <button onClick={() => setChatOpen(false)} aria-label="Close chat" className="text-stone-400 hover:text-amber-200"><X size={13} /></button>
              </div>
              <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                {(roomView?.chat ?? []).length === 0 && <div className="py-2 text-center text-[11px] text-stone-500">Say hello</div>}
                {(roomView?.chat ?? []).map((m) => (
                  <div key={m.id} className={cn("rounded-lg px-2 py-1 text-[11px]", m.player === room.playerId ? "bg-amber-300/15 text-amber-100" : "bg-white/5 text-stone-200")}>
                    <span className="font-bold text-amber-200/90">{m.name}: </span>{m.text}
                  </div>
                ))}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); sendChat(); }} className="mt-1 flex gap-1">
                <input
                  aria-label="Chat message"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={240}
                  placeholder="Message…"
                  className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/45 px-2 py-1 text-xs text-amber-50 outline-none placeholder:text-stone-500 focus:border-amber-300"
                />
                <Btn type="submit" disabled={!draft.trim()}>Send</Btn>
              </form>
            </div>
          )}
          <button
            onClick={() => setChatOpen((o) => !o)}
            aria-label="Room chat"
            className="rounded-full border border-amber-200/40 bg-black/70 px-3 py-2 text-sm font-bold text-amber-100 shadow-lg active:scale-95"
          >
            <MessageCircle size={17} />{(roomView?.chat ?? []).length > 0 && !chatOpen ? <span className="ml-1 text-xs">{roomView?.chat.length}</span> : null}
          </button>
        </div>
      )}
      {over && !showOver && !banner && (
        <Btn variant="gold" className="absolute bottom-4 left-1/2 -translate-x-1/2" onClick={() => setShowOver(true)}>Show result</Btn>
      )}
    </div>
  );

  const coachBox = (
    <Panel className={cn(phone && "flex h-[4.75rem] shrink-0 flex-col justify-center overflow-hidden rounded-xl p-2")}>
      <div className="truncate text-sm font-bold text-emerald-300">{coach.title}</div>
      {help && <div className={cn("text-xs leading-snug text-stone-300", phone && "line-clamp-2 min-h-8")}>{coach.text}</div>}
    </Panel>
  );

  return (
    <div className={cn("flex h-dvh w-full bg-[#0b0916] text-amber-50", phone ? "flex-col landscape:flex-row" : "flex-row")}>
      {phone ? (
        <>
          <div className="flex shrink-0 flex-col gap-2 p-2 landscape:order-2 landscape:w-44 landscape:justify-between landscape:overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              {title}
              <div className="flex gap-1">
                <Btn onClick={() => setGuide(true)} aria-label="How to play"><HelpCircle size={15} /></Btn>
                <Btn onClick={() => setMenu(true)} aria-label="Menu"><MenuIcon size={16} /></Btn>
              </div>
            </div>
            <div className="flex gap-2 landscape:flex-col">{playerCard(other(viewColor))}{playerCard(viewColor)}</div>
          </div>
          {stage}
          <div className="flex shrink-0 flex-col gap-2 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] landscape:order-3 landscape:w-36 landscape:justify-center">
            {coachBox}
            <div className="grid grid-cols-6 gap-1 landscape:grid-cols-2">
              {([
                [Lightbulb, "Hint", askHint, !canAct || hinting || online],
                [Undo2, "Undo", undo, !canUndo],
                [RotateCcw, "Left", () => engine.current?.rotateBy(-Math.PI / 4), false],
                [RotateCw, "Right", () => engine.current?.rotateBy(Math.PI / 4), false],
                [Eye, "View", () => engine.current?.toggleTop(), false],
                [Target, "Center", () => engine.current?.resetView(viewColor), false],
              ] as const).map(([Icon, label, fn, off]) => (
                <Btn key={label} disabled={off} onClick={() => void fn()} className="flex h-12 flex-col items-center justify-center px-0 py-1">
                  <Icon size={17} className="leading-none" />
                  <span className="text-[10px] font-medium">{label}</span>
                </Btn>
              ))}
            </div>
          </div>
        </>
      ) : (
        <>
          {stage}
          <aside className="flex w-72 shrink-0 flex-col gap-3 overflow-y-auto border-l border-amber-200/10 p-3 xl:w-80">
            {title}
            <div className="flex flex-col gap-2">{playerCard(other(viewColor))}{playerCard(viewColor)}</div>
            {coachBox}
            <div className="grid grid-cols-2 gap-2">
              <Btn variant="gold" disabled={!canAct || hinting || online} onClick={() => void askHint()}><Lightbulb size={14} className="mr-1 inline" />{hinting ? "Thinking…" : "Hint (H)"}</Btn>
              <Btn disabled={!canUndo} onClick={undo}><Undo2 size={14} className="mr-1 inline" /> Undo (U)</Btn>
              <Btn onClick={() => engine.current?.toggleTop()}><Eye size={14} className="mr-1 inline" /> View (V)</Btn>
              <Btn onClick={() => engine.current?.resetView(viewColor)}><Target size={14} className="mr-1 inline" /> Reset (C)</Btn>
              <Btn onClick={() => setGuide(true)}><HelpCircle size={14} className="mr-1 inline" /> How to play</Btn>
              <Btn onClick={() => setMenu(true)}><MenuIcon size={14} className="mr-1 inline" /> Options</Btn>
            </div>
            <Panel className="min-h-24 flex-1 overflow-y-auto">
              <div className="mb-1 text-xs font-bold uppercase tracking-widest text-stone-400">Moves</div>
              <div className="grid grid-cols-[2rem_1fr_1fr] gap-x-2 font-mono text-xs text-stone-300">
                {chess.history().reduce<string[][]>((acc, m, i) => { if (i % 2) acc[acc.length - 1].push(m); else acc.push([m]); return acc; }, []).reverse().map((row, i, all) => (
                  <div key={all.length - i} className="contents"><span className="text-stone-500">{all.length - i}.</span><span>{row[0]}</span><span>{row[1]}</span></div>
                ))}
              </div>
            </Panel>
            <div className="text-[10px] leading-relaxed text-stone-500">Arrows + Enter to move · Q/E rotate · +/- zoom · F skip · M mute · R restart</div>
          </aside>
        </>
      )}

      {promo && (
        <Modal>
          <h2 className="font-title text-center text-xl text-amber-200">Promote your Pawn</h2>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {(["q", "r", "b", "n"] as const).map((t) => (
              <Btn key={t} className="flex flex-col items-center" onClick={() => promote(t)}>
                <span className="text-4xl">{PIECES[t].icon}</span>{PIECES[t].name}
              </Btn>
            ))}
          </div>
          <Btn className="mt-3 w-full" onClick={() => setPromo(null)}>Cancel</Btn>
        </Modal>
      )}

      {menu && (
        <Modal onClose={() => setMenu(false)} className="max-w-xs">
          <h2 className="font-title mb-3 text-center text-xl text-amber-200">Options</h2>
          <div className="flex flex-col gap-2">
            <Btn onClick={() => setHelp(!help)}><GraduationCap size={14} className="mr-1 inline" /> Beginner help: {help ? "On" : "Off"}</Btn>
            <Btn
              onClick={() => { const next = !spoilers; setSpoilers(next); store.setSpoilers(next); if (!next) { setHint(null); } }}
              title="When off, nobody is warned that a check or a dangerous attack is coming"
            >
              <TriangleAlert size={14} className="mr-1 inline" /> Check warnings: {spoilers ? "On" : "Off"}
            </Btn>
            <Btn onClick={toggleMute}>{muted ? <VolumeX size={14} className="mr-1 inline" /> : <Volume2 size={14} className="mr-1 inline" />} Sound: {muted ? "Off" : "On"}</Btn>
            <MusicControls compact />
            <Btn onClick={() => { setCinematic(!cinematic); if (engine.current) engine.current.cinematic = !cinematic; }}><Film size={14} className="mr-1 inline" /> Kill camera: {cinematic ? "On" : "Off"}</Btn>
            <Btn onClick={() => { const next = !noDraw; setNoDraw(next); store.setNoDraw(next); }}>
              <Ban size={14} className="mr-1 inline" /> No draws: {noDraw ? "On" : "Off"}
            </Btn>
            {online && <Btn onClick={() => setChatOpen((o) => !o)}><MessageCircle size={14} className="mr-1 inline" /> Chat</Btn>}
            {mode === "local" && (
              <Btn onClick={() => { setAutoRotate(!autoRotate); engine.current?.setSide(!autoRotate ? turn : "w"); }}><Move3d size={14} className="mr-1 inline" /> Turn board each move: {autoRotate ? "On" : "Off"}</Btn>
            )}
            {online && <Btn onClick={() => { if (room) void navigator.clipboard?.writeText(roomLink(room.code)).catch(() => {}); }}><Link2 size={14} className="mr-1 inline" /> Copy room link</Btn>}
            <Btn disabled={online && room?.role !== "host" && !over} onClick={restart}><RotateCcw size={14} className="mr-1 inline" />{online && room?.role !== "host" ? "Request rematch" : "Restart"}</Btn>
            <Btn variant="danger" onClick={onExit}><Home size={14} className="mr-1 inline" /> Main menu</Btn>
            <Btn variant="gold" onClick={() => setMenu(false)}>Resume</Btn>
          </div>
        </Modal>
      )}

      {over && showOver && (
        <Modal className="max-w-sm">
          <div className="text-center">
            <div className="flex justify-center text-amber-300">
              {over.won ? <Trophy size={54} strokeWidth={1.5} /> : over.title === "Draw" ? <Handshake size={54} strokeWidth={1.5} /> : <Skull size={54} strokeWidth={1.5} />}
            </div>
            <h2 className="font-title mt-2 text-3xl font-black text-amber-200">{over.title}</h2>
            <p className="text-sm text-stone-300">{over.sub}</p>
            <div className="my-3 rounded-xl bg-white/5 p-3">
              <div className="font-title text-2xl text-amber-100">{bot ? myScore : `${scores.w} : ${scores.b}`}</div>
              <div className="text-xs text-stone-400">{over.bonus ? `includes +${over.bonus} victory bonus · ` : ""}best {store.highScore()}</div>
            </div>
            <div className="flex flex-col gap-2">
              {bot && over.won && level < LEVELS.length && (
                <Btn variant="gold" onClick={() => onNext({ ...config, level: level + 1, startScore: myScore })}>Next level: {LEVELS[level].name} <ArrowRight size={15} className="ml-1 inline" /></Btn>
              )}
              <Btn onClick={() => { if (online) { room?.reset(); setShowOver(false); } else onNext({ ...config, startScore: bot ? config.startScore : 0 }); }}>
                <RotateCcw size={14} className="mr-1 inline" /> {online && room?.role !== "host" ? "Request rematch" : "Play again"}
              </Btn>
              <div className="grid grid-cols-2 gap-2">
                <Btn onClick={() => setShowOver(false)}>View board</Btn>
                <Btn onClick={onExit}><Home size={14} className="mr-1 inline" /> Menu</Btn>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {guide && <Guide device={device} onClose={() => setGuide(false)} />}
    </div>
  );
}
