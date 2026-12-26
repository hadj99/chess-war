import { MqttTransport } from "./mqtt";
import { accountTopic, type Account } from "./auth";

/** Friends, presence and duel invites over the same public relays as the rooms. */

export type Friend = { id: string; name: string; since: number };
export type Invite = { id: string; fromId: string; fromName: string; code: string; at: number };
export type SocialStatus = "connecting" | "online" | "offline";
export type SocialView = {
  me: { id: string; name: string };
  friends: Friend[];
  online: Record<string, boolean>;
  rooms: Record<string, string | null>;
  invites: Invite[];
  status: SocialStatus;
};

const relays = ["wss://mqtt.eclipseprojects.io:443/mqtt", "wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const prefix = "battle-chess/social/v1";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

const newId = () => {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else bytes.forEach((_, i) => { bytes[i] = Math.floor(Math.random() * 256); });
  return [...bytes].map((n) => ALPHABET[n % ALPHABET.length]).join("");
};
export const cleanFriendCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
export const prettyCode = (id: string) => `${id.slice(0, 4)}-${id.slice(4, 8)}`;

export class Social {
  private _id: string;
  private account: Account | null = null;
  private name: string;
  private friends: Friend[] = [];
  private online: Record<string, boolean> = {};
  private rooms: Record<string, string | null> = {};
  private invites: Invite[] = [];
  private status: SocialStatus = "connecting";
  private myRoom: string | null = null;
  private transport: MqttTransport;
  private listeners = new Set<(v: SocialView) => void>();
  private timer: ReturnType<typeof setInterval>;
  private seenInvites = new Set<string>();
  private closed = false;

  get id() { return this._id; }
  /** The signed-in account, or null when playing as a guest. */
  get signedIn() { return this.account; }

  constructor(urls = relays) {
    this._id = read("bc-uid") || newId();
    write("bc-uid", this._id);
    this.name = read("bc-name") || "Player";
    try {
      const raw = read("bc-friends");
      const list = raw ? (JSON.parse(raw) as Friend[]) : [];
      if (Array.isArray(list)) this.friends = list.filter((f) => f && typeof f.id === "string" && typeof f.name === "string").slice(0, 40);
    } catch { /* ignore */ }

    this.transport = new MqttTransport({
      urls,
      onStatus: (connected) => { this.status = connected ? "online" : this.status === "online" ? "connecting" : this.status; this.emit(); },
      onReady: () => {
        this.status = "online";
        this.transport.subscribe(`${prefix}/presence/${this._id}`);
        this.transport.subscribe(`${prefix}/inbox/${this._id}`);
        this.friends.forEach((f) => this.transport.subscribe(`${prefix}/presence/${f.id}`));
        this.beacon();
        this.emit();
      },
      onMessage: (topic, data) => this.message(topic, data),
    });

    this.timer = setInterval(() => {
      if (this.closed) return;
      this.beacon();
      const now = Date.now();
      // presence goes stale after 40s
      let changed = false;
      this.friends.forEach((f) => {
        if (this.online[f.id] && (this.lastSeen[f.id] ?? 0) < now - 40000) { this.online[f.id] = false; changed = true; }
      });
      const before = this.invites.length;
      this.invites = this.invites.filter((i) => now - i.at < 5 * 60 * 1000);
      if (changed || this.invites.length !== before) this.emit();
    }, 9000);
  }

  private lastSeen: Record<string, number> = {};

  get view(): SocialView {
    return { me: { id: this.id, name: this.name }, friends: [...this.friends], online: { ...this.online }, rooms: { ...this.rooms }, invites: [...this.invites], status: this.status };
  }

  subscribe(fn: (v: SocialView) => void) { this.listeners.add(fn); fn(this.view); return () => { this.listeners.delete(fn); }; }
  private emit() { if (!this.closed) this.listeners.forEach((fn) => fn(this.view)); }

  setName(name: string) {
    const clean = name.trim().slice(0, 18);
    if (!clean) return;
    this.name = clean; write("bc-name", clean);
    if (this.account) {
      this.account = { ...this.account, name: clean, updated: Date.now() };
      this.transport.publish(accountTopic(this.account.id), this.account, true);
    }
    this.beacon(); this.emit();
  }

  private saveFriends() {
    write("bc-friends", JSON.stringify(this.friends));
    if (this.account) {
      this.account = { ...this.account, friends: this.friends.map((f) => f.id), updated: Date.now() };
      this.transport.publish(accountTopic(this.account.id), this.account, true);
    }
  }

  /**
   * Sign in (or out) — the identity, the friend list and the friend code all
   * follow the account, so the app and the web site see the same friends.
   */
  attach(account: Account | null) {
    this.account = account;
    this.online = {}; this.rooms = {}; this.lastSeen = {}; this.invites = [];
    if (account) {
      this._id = account.id;
      this.name = account.name;
      this.friends = account.friends.map((id) => ({ id, name: prettyCode(id), since: Date.now() }));
    } else {
      this._id = read("bc-uid") || newId();
      write("bc-uid", this._id);
      this.name = read("bc-name") || "Player";
      try {
        const raw = read("bc-friends");
        const list = raw ? (JSON.parse(raw) as Friend[]) : [];
        this.friends = Array.isArray(list) ? list.filter((f) => f && typeof f.id === "string" && typeof f.name === "string").slice(0, 40) : [];
      } catch { this.friends = []; }
    }
    this.transport.subscribe(`${prefix}/presence/${this._id}`);
    this.transport.subscribe(`${prefix}/inbox/${this._id}`);
    this.friends.forEach((f) => this.transport.subscribe(`${prefix}/presence/${f.id}`));
    this.beacon();
    this.emit();
  }

  addFriend(code: string, name?: string): { ok: boolean; error?: string } {
    const id = cleanFriendCode(code);
    if (id.length < 6) return { ok: false, error: "That friend code looks too short." };
    if (id === this._id) return { ok: false, error: "That is your own code." };
    if (this.friends.some((f) => f.id === id)) return { ok: false, error: "Already in your friends." };
    if (this.friends.length >= 40) return { ok: false, error: "Friend list is full." };
    this.friends = [...this.friends, { id, name: (name || prettyCode(id)).slice(0, 18), since: Date.now() }];
    this.online[id] = false;
    this.saveFriends();
    this.transport.subscribe(`${prefix}/presence/${id}`);
    this.beacon();
    return { ok: true };
  }

  removeFriend(id: string) {
    this.friends = this.friends.filter((f) => f.id !== id);
    this.saveFriends(); this.emit();
  }

  /** Tell a friend that a room is waiting for them. */
  invite(friendId: string, code: string) {
    this.transport.publish(`${prefix}/inbox/${friendId}`, {
      type: "invite",
      id: `${this._id}-${Date.now()}`,
      fromId: this._id,
      fromName: this.name,
      code,
      at: Date.now(),
    });
  }

  dismissInvite(id: string) { this.invites = this.invites.filter((i) => i.id !== id); this.emit(); }

  /** Presence keeps the friends list fresh and tells them which room we are in (for spectating). */
  private beacon() {
    this.transport.publish(`${prefix}/presence/${this._id}`, { type: "presence", id: this._id, name: this.name, room: this.myRoom, at: Date.now() }, true);
  }

  setRoom(code: string | null) {
    this.myRoom = code;
    this.beacon(); this.emit();
  }

  private message(topic: string, raw: string) {
    if (this.closed) return;
    let data: Record<string, unknown>;
    try { const parsed = JSON.parse(raw); if (!parsed || typeof parsed !== "object") return; data = parsed; } catch { return; }

    if (topic === `${prefix}/inbox/${this._id}` && data.type === "invite") {
      const id = String(data.id ?? "");
      if (!id || this.seenInvites.has(id) || typeof data.code !== "string") return;
      this.seenInvites.add(id);
      if (this.seenInvites.size > 200) this.seenInvites.delete(this.seenInvites.values().next().value!);
      this.invites = [...this.invites, { id, fromId: String(data.fromId ?? ""), fromName: String(data.fromName ?? "Friend"), code: String(data.code), at: Number(data.at) || Date.now() }].slice(-6);
      this.emit();
      return;
    }

    const presenceId = topic.startsWith(`${prefix}/presence/`) ? topic.slice(`${prefix}/presence/`.length) : null;
    if (!presenceId) return;
    if (presenceId === this._id) return;
    const friend = this.friends.find((f) => f.id === presenceId);
    if (!friend) return;
    if (data.type !== "presence" || (data.at && Date.now() - Number(data.at) > 60000)) return;
    this.lastSeen[presenceId] = Date.now();
    const wasOnline = this.online[presenceId];
    this.online[presenceId] = true;
    const room = typeof data.room === "string" ? data.room : null;
    const changedRoom = this.rooms[presenceId] !== room;
    this.rooms[presenceId] = room;
    if (typeof data.name === "string" && data.name && data.name !== friend.name) {
      this.friends = this.friends.map((f) => (f.id === presenceId ? { ...f, name: data.name as string } : f));
      this.saveFriends();
    }
    if (!wasOnline || changedRoom) this.emit();
  }

  close() {
    this.closed = true;
    clearInterval(this.timer);
    this.transport.close();
    this.listeners.clear();
  }
}
