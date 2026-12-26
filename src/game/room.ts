import { Chess } from "chess.js";
import { MqttTransport } from "./mqtt";

export type RoomMove = { from: string; to: string; promotion?: string };
export type RoomRole = "host" | "guest" | "spectator";
export type RoomStatus = "connecting" | "connected" | "reconnecting" | "offline";
export type RoomSnapshot = { room: string; host: string; guest: string | null; revision: number; generation: number; moves: RoomMove[]; updated: number; guestOnline: boolean; closed?: boolean };
export type ChatMessage = { id: string; player: string; name: string; text: string; at: number };
export type RoomView = { snapshot: RoomSnapshot | null; status: RoomStatus; hostOnline: boolean; guestOnline: boolean; error: string | null; viewers: number; chat: ChatMessage[] };

type Command = { type: string; room: string; player: string; id?: string; move?: RoomMove };
const relays = ["wss://mqtt.eclipseprojects.io:443/mqtt", "wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const prefix = "battle-chess/duel/v3";
const presenceTimeout = 25000;

const random = () => typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const read = (key: string) => { try { return sessionStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch { /* private mode */ } };
const remove = (key: string) => { try { sessionStorage.removeItem(key); } catch { /* private mode */ } };
const coords = (s: unknown): s is string => typeof s === "string" && /^[a-h][1-8]$/.test(s);
const isMove = (m: unknown): m is RoomMove => !!m && typeof m === "object" && coords((m as RoomMove).from) && coords((m as RoomMove).to) && (!(m as RoomMove).promotion || /^[qrbn]$/.test((m as RoomMove).promotion!));
const validState = (s: unknown): s is RoomSnapshot => {
  if (!s || typeof s !== "object") return false;
  const v = s as RoomSnapshot;
  return typeof v.room === "string" && typeof v.host === "string" && (v.guest === null || typeof v.guest === "string") && Number.isInteger(v.revision) && v.revision >= 0 && Number.isInteger(v.generation) && v.generation >= 0 && Array.isArray(v.moves) && v.moves.length <= 2000 && v.moves.every(isMove) && typeof v.updated === "number" && typeof v.guestOnline === "boolean";
};

export function roomCode() {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else bytes.forEach((_, i) => { bytes[i] = Math.floor(Math.random() * 256); });
  return [...bytes].map((n) => alphabet[n % alphabet.length]).join("");
}
export const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
export const validCode = (code: string) => /^[A-Z0-9]{6}$/.test(code);
export function roomLink(code: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("room", code); url.hash = "";
  return url.toString();
}
export function savedRoomRole(code: string): RoomRole | null {
  const role = read(`bc-role:${code}`);
  return role === "host" || role === "guest" ? role : null;
}

export class RoomClient {
  readonly code: string;
  readonly role: RoomRole;
  readonly playerId: string;
  private transport: MqttTransport;
  private listeners = new Set<(view: RoomView) => void>();
  private state: RoomSnapshot | null = null;
  private chess = new Chess();
  private status: RoomStatus = "connecting";
  private error: string | null = null;
  private lastHost = 0;
  private lastGuest = 0;
  private lastGuestId: string | null = null;
  private seen = new Set<string>();
  private interval: ReturnType<typeof setInterval>;
  private started = Date.now();
  private closed = false;
  private hostId: string | null = null;
  private retryMove: { id: string; move: RoomMove; until: number; base: number } | null = null;
  private chat: ChatMessage[] = [];
  private viewers = new Set<string>();

  constructor(code: string, role: RoomRole, urls = relays) {
    this.code = cleanCode(code); this.role = role;
    if (role === "spectator") {
      this.playerId = random();
    } else {
      const savedId = read(`bc-player:${this.code}:${role}`);
      this.playerId = savedId || random();
      write(`bc-player:${this.code}:${role}`, this.playerId);
      write(`bc-role:${this.code}`, role);
    }
    if (role === "host") {
      const saved = read(`bc-state:${this.code}`);
      try { const parsed = JSON.parse(saved || "null"); if (validState(parsed) && parsed.host === this.playerId && !parsed.closed) this.state = { ...parsed, guestOnline: false, updated: Date.now() }; } catch { /* corrupt session */ }
      if (!this.state) this.state = { room: this.code, host: this.playerId, guest: null, revision: 0, generation: 0, moves: [], updated: Date.now(), guestOnline: false };
      this.state.moves.forEach((m) => { try { this.chess.move(m); } catch { /* invalid saved move */ } });
      this.lastGuestId = this.state.guest;
    }
    this.transport = new MqttTransport({ urls, onStatus: (connected) => this.connected(connected), onReady: () => this.ready(), onMessage: (topic, data) => this.message(topic, data) });
    this.transport.subscribe(`${prefix}/${this.code}/#`);
    this.interval = setInterval(() => this.tick(), 3500);
  }

  get view(): RoomView {
    const connected = this.status === "connected";
    const fresh = this.state ? Date.now() - this.state.updated < presenceTimeout : false;
    if (this.role === "spectator") {
      return {
        snapshot: this.state,
        status: this.status,
        hostOnline: fresh && !this.state?.closed,
        guestOnline: !!this.state?.guest && fresh,
        error: this.state?.closed ? "This match is over." : this.state ? null : "Looking for that match…",
        viewers: this.viewers.size,
        chat: this.chat,
      };
    }
    return { snapshot: this.state, status: this.status, hostOnline: this.role === "host" ? connected : connected && Date.now() - this.lastHost < presenceTimeout, guestOnline: !!this.state?.guest && (this.role === "guest" ? (this.state.guestOnline && connected) : Date.now() - this.lastGuest < presenceTimeout), error: this.error, viewers: this.viewers.size, chat: this.chat };
  }

  /** Chat message to everyone in the room (players and spectators). */
  say(text: string, name: string) {
    const clean = text.replace(/\s+/g, " ").trim().slice(0, 240);
    if (!clean || this.closed) return;
    const msg: ChatMessage = { id: random(), player: this.playerId, name: name.slice(0, 18) || "Player", text: clean, at: Date.now() };
    this.pushChat(msg);
    this.transport.publish(this.topic("chat"), { room: this.code, ...msg });
  }

  private pushChat(msg: ChatMessage) {
    if (this.chat.some((m) => m.id === msg.id)) return;
    this.chat = [...this.chat, msg].slice(-80);
    this.emit();
  }

  subscribe(listener: (view: RoomView) => void) { this.listeners.add(listener); listener(this.view); return () => { this.listeners.delete(listener); }; }
  private emit() { if (!this.closed) this.listeners.forEach((fn) => fn(this.view)); }
  private setError(error: string | null) { if (this.error !== error) { this.error = error; this.emit(); } }
  private connected(connected: boolean) {
    if (this.closed) return;
    if (connected) { this.status = "connected"; if (this.error === "No relay is reachable. Check your connection and retry.") this.error = null; }
    else if (this.status === "connected" || this.status === "reconnecting") this.status = "reconnecting";
    this.emit();
  }
  private ready() {
    if (this.role === "host") { this.publish(); return; }
    if (this.role === "spectator") { this.transport.publish(this.topic("watch"), { room: this.code, player: this.playerId }); return; }
    this.command("join");
  }
  private topic(kind: string) { return `${prefix}/${this.code}/${kind}`; }
  private command(type: string, move?: RoomMove, id?: string) {
    const data: Command = { type, room: this.code, player: this.playerId, ...(move ? { move } : {}), ...(id ? { id } : {}) };
    this.transport.publish(this.topic("commands"), data);
  }
  private publish() {
    if (this.role !== "host" || !this.state || this.closed) return;
    this.state = { ...this.state, updated: Date.now() };
    write(`bc-state:${this.code}`, JSON.stringify(this.state));
    this.transport.publish(this.topic("state"), this.state, true);
    this.emit();
  }
  private bump() { if (this.state) this.state = { ...this.state, revision: this.state.revision + 1 }; }
  private response(player: string, message: string) { this.transport.publish(this.topic("responses"), { room: this.code, player, message, host: this.playerId }); }

  private message(topic: string, raw: string) {
    if (this.closed) return;
    let data: Record<string, unknown>;
    try { const parsed = JSON.parse(raw); if (!parsed || typeof parsed !== "object") return; data = parsed; } catch { return; }
    if (data.room !== this.code) return;
    if (topic === this.topic("chat")) {
      const msg = data as unknown as ChatMessage;
      if (typeof msg.id === "string" && typeof msg.text === "string" && typeof msg.player === "string") {
        this.pushChat({ id: msg.id, player: msg.player, name: String(msg.name ?? "Player").slice(0, 18), text: String(msg.text).slice(0, 240), at: Number(msg.at) || Date.now() });
      }
      return;
    }
    if (topic === this.topic("watch") && typeof data.player === "string") {
      this.viewers.add(data.player);
      return;
    }
    if (topic === this.topic("state") && validState(data)) {
      if (this.role === "host") {
        if (data.host === this.playerId && data.generation === this.state?.generation && data.revision > (this.state?.revision ?? -1)) {
          const c = new Chess();
          try { data.moves.forEach((m) => c.move(m)); } catch { return; }
          this.state = data; this.chess = c; this.emit();
        }
        return;
      }
      if (this.role === "spectator") {
        if (!this.state || data.generation !== this.state.generation || data.revision > this.state.revision || data.updated >= this.state.updated) {
          this.state = data; this.hostId = data.host; this.emit();
        }
        return;
      }
      if (this.hostId && this.hostId !== data.host) return;
      if (data.closed) { this.setError("The host closed the room."); this.state = data; this.emit(); return; }
      if (!this.state || data.host !== this.state.host || data.generation > this.state.generation || (data.generation === this.state.generation && (data.revision > this.state.revision || (data.revision === this.state.revision && data.updated >= this.state.updated)))) {
        if (data.moves.length && this.state?.host === data.host && data.generation === this.state.generation && data.revision > this.state.revision && data.moves.length < this.state.moves.length) return;
        this.hostId = data.host; this.state = data;
        if (Date.now() - data.updated < presenceTimeout) { this.lastHost = Date.now(); if (this.error?.startsWith("Room not found") || this.error?.startsWith("The host is")) this.error = null; }
        if (data.guest === this.playerId) { this.error = null; if (this.retryMove && data.moves.length > this.retryMove.base) this.retryMove = null; }
        else if (data.guest && data.guest !== this.playerId) this.error = "This room is full. Ask your friend to make a new room.";
        this.emit();
      }
    } else if (topic === this.topic("commands") && this.role === "host") {
      if (typeof data.player !== "string" || data.player === this.playerId) return;
      const cmd = data as Command;
      if (cmd.id && this.seen.has(cmd.id)) { this.publish(); return; }
      if (cmd.id) { this.seen.add(cmd.id); if (this.seen.size > 500) this.seen.delete(this.seen.values().next().value!); }
      if (cmd.type === "join") {
        if (this.state?.guest && this.state.guest !== cmd.player) { this.response(cmd.player, "This room is full. Ask your friend to make a new room."); return; }
        if (!this.state) return;
        if (this.lastGuestId && this.lastGuestId !== cmd.player && this.state.moves.length) { this.chess = new Chess(); this.state = { ...this.state, moves: [], generation: this.state.generation + 1 }; }
        if (this.state.guest !== cmd.player || !this.state.guestOnline) { this.state = { ...this.state, guest: cmd.player, guestOnline: true }; this.bump(); }
        this.lastGuestId = cmd.player; this.lastGuest = Date.now(); this.publish();
      } else if (cmd.type === "ping" && this.state?.guest === cmd.player) {
        this.lastGuest = Date.now();
        if (!this.state.guestOnline) { this.state = { ...this.state, guestOnline: true }; this.publish(); }
      } else if (cmd.type === "bye" && this.state?.guest === cmd.player) {
        this.state = { ...this.state, guest: null, guestOnline: false }; this.bump(); this.publish();
      } else if (cmd.type === "move" && this.state?.guest === cmd.player && isMove(cmd.move)) {
        if (this.chess.turn() !== "b") { this.response(cmd.player, "It is not your turn yet."); return; }
        this.lastGuest = Date.now();
        if (!this.applyMove(cmd.move)) this.response(cmd.player, "That move is no longer legal. Try again.");
      } else if (cmd.type === "reset" && this.state?.guest === cmd.player && this.chess.isGameOver()) {
        this.reset();
      }
    } else if (topic === this.topic("responses") && this.role === "guest" && data.player === this.playerId && typeof data.message === "string") {
      if (this.hostId && data.host !== this.hostId) return;
      this.retryMove = null; this.setError(data.message);
    }
  }

  private applyMove(move: RoomMove) {
    if (!this.state || this.state.closed) return false;
    try { this.chess.move(move); } catch { return false; }
    this.state = { ...this.state, moves: [...this.state.moves, { from: move.from, to: move.to, ...(move.promotion ? { promotion: move.promotion } : {}) }] };
    this.bump(); this.publish(); return true;
  }

  move(move: RoomMove) {
    if (this.role === "spectator") return;
    if (!isMove(move) || this.state?.closed || this.status !== "connected") return;
    if (this.role === "host") {
      if (this.chess.turn() !== "w") return;
      if (!this.applyMove(move)) this.setError("That move is not legal.");
    } else if (this.state?.guest === this.playerId) {
      const id = random(); this.retryMove = { id, move, until: Date.now() + 7000, base: this.state.moves.length };
      this.command("move", move, id);
    }
  }

  reset() {
    if (this.role === "spectator") return;
    if (this.role === "host" && this.state) {
      this.chess = new Chess(); this.state = { ...this.state, moves: [], generation: this.state.generation + 1 }; this.bump(); this.publish();
    } else if (this.role === "guest") this.command("reset", undefined, random());
  }

  private tick() {
    if (this.closed) return;
    if (this.role === "spectator") { this.emit(); return; }
    if (this.role === "host") {
      if (this.state?.guest && this.state.guestOnline && Date.now() - this.lastGuest > presenceTimeout) { this.state = { ...this.state, guestOnline: false }; this.publish(); }
      else this.publish();
    } else {
      if (this.state?.guest !== this.playerId) this.command("join");
      else this.command("ping");
      if (this.retryMove) {
        if (Date.now() > this.retryMove.until) { this.retryMove = null; this.setError("Move was not received. Check your connection and try again."); }
        else this.command("move", this.retryMove.move, this.retryMove.id);
      }
      if (!this.state && Date.now() - this.started > 10000 && this.status === "connected") this.setError("Room not found. Check the code and ask your friend to keep their game open.");
      if (this.state && (!this.lastHost || Date.now() - this.lastHost > presenceTimeout) && (!this.state.guest || this.state.guest === this.playerId)) this.setError("The host is reconnecting. Keep this screen open.");
      this.emit();
    }
    if (this.status !== "connected" && Date.now() - this.started > 12000) { this.status = "offline"; this.setError("No relay is reachable. Check your connection and retry."); }
  }

  close(notify = true) {
    if (this.closed) return;
    if (this.role === "spectator") { this.closed = true; clearInterval(this.interval); this.transport.close(); this.listeners.clear(); return; }
    if (notify && this.role === "host" && this.state) { this.state = { ...this.state, closed: true, updated: Date.now() }; this.bump(); this.transport.publish(this.topic("state"), this.state, true); }
    if (notify && this.role === "guest") this.command("bye");
    this.closed = true; clearInterval(this.interval); this.transport.close(); this.listeners.clear();
    if (notify) { remove(`bc-role:${this.code}`); if (this.role === "host") remove(`bc-state:${this.code}`); }
  }
}
