import { MqttTransport } from "./mqtt";

/**
 * A very small account system that works the same in the Android app and on the
 * web site: the profile (hashed password + friends) lives on the public relays
 * the game already uses for online play, so one login works everywhere.
 *
 * Nothing secret is ever published: the password is salted and stretched with
 * PBKDF2-SHA256 and only that digest leaves the device.
 */

export type Account = {
  id: string;
  name: string;
  salt: string;
  hash: string;
  friends: string[];
  created: number;
  updated: number;
};

const relays = ["wss://mqtt.eclipseprojects.io:443/mqtt", "wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const ROOT = "battle-chess/accounts/v2";
const SESSION = "bc-session";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const slugName = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16);
export const accountTopic = (id: string) => `${ROOT}/${id}`;
export const indexTopic = (slug: string) => `${ROOT}/index/${slug}`;

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const randHex = (n: number) => {
  const b = new Uint8Array(n);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(b);
  else b.forEach((_, i) => { b[i] = Math.floor(Math.random() * 256); });
  return hex(b.buffer);
};
const newId = () => {
  const b = new Uint8Array(8);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(b);
  else b.forEach((_, i) => { b[i] = Math.floor(Math.random() * 256); });
  return [...b].map((n) => ALPHABET[n % ALPHABET.length]).join("");
};

export async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    // very old webviews: a plain digest is better than nothing
    let h = 0x811c9dc5;
    for (const byte of data) { h ^= byte; h = Math.imul(h, 0x01000193) >>> 0; }
    return `fnv${h.toString(16)}`;
  }
  const key = await subtle.importKey("raw", data, "PBKDF2", false, ["deriveBits"]);
  const bits = await subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 120000 }, key, 256);
  return hex(bits);
}

export type Session = { id: string; name: string };

export function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    return s && typeof s.id === "string" && typeof s.name === "string" ? s : null;
  } catch { return null; }
}

export function writeSession(s: Session | null) {
  try {
    if (s) localStorage.setItem(SESSION, JSON.stringify(s));
    else localStorage.removeItem(SESSION);
  } catch { /* private mode */ }
}

type Waiter = { resolve: (v: string | null) => void };

/** Talks to the relays just long enough to log in or create an account. */
export class Auth {
  private transport: MqttTransport;
  private waiters = new Map<string, Waiter>();
  private online = false;
  private closed = false;
  private pending: Array<{ topic: string; data: unknown; retain: boolean }> = [];

  constructor(urls = relays) {
    this.transport = new MqttTransport({
      urls,
      onStatus: (connected) => { this.online = connected; },
      onReady: () => {
        this.online = true;
        // anything queued before the socket opened is published now
        this.pending.forEach((p) => this.transport.publish(p.topic, p.data, p.retain));
        this.pending = [];
      },
      onMessage: (topic, data) => {
        const w = this.waiters.get(topic);
        if (!w) return;
        this.waiters.delete(topic);
        w.resolve(data);
      },
    });
  }

  get connected() { return this.online; }

  private read(topic: string, ms = 3500): Promise<string | null> {
    return new Promise((resolve) => {
      if (this.closed) { resolve(null); return; }
      const timer = setTimeout(() => { this.waiters.delete(topic); resolve(null); }, ms);
      this.waiters.set(topic, { resolve: (v) => { clearTimeout(timer); resolve(v); } });
      // refresh (not subscribe) so a retained message is re-delivered on a retry
      this.transport.refresh(topic);
    });
  }

  async find(slug: string): Promise<{ id: string } | null> {
    const raw = await this.read(indexTopic(slug));
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { id?: string };
      return parsed?.id ? { id: parsed.id } : null;
    } catch { return null; }
  }

  async load(id: string): Promise<Account | null> {
    const raw = await this.read(accountTopic(id));
    if (!raw) return null;
    try {
      const acc = JSON.parse(raw) as Account;
      return acc && acc.id === id && typeof acc.hash === "string" ? acc : null;
    } catch { return null; }
  }

  private send(topic: string, data: unknown) {
    if (this.online) this.transport.publish(topic, data, true);
    else this.pending.push({ topic, data, retain: true });
  }

  publish(account: Account) {
    const payload = { ...account, updated: Date.now() };
    this.send(accountTopic(account.id), payload);
    this.send(indexTopic(slugName(account.name)), { id: account.id, name: account.name });
  }

  /** Create a brand new account. Usernames are unique on the relays. */
  async register(name: string, password: string): Promise<{ account?: Account; error?: string }> {
    const clean = name.trim().slice(0, 16);
    const slug = slugName(clean);
    if (slug.length < 3) return { error: "Use at least 3 letters or numbers in your name." };
    if (password.length < 4) return { error: "Choose a password of at least 4 characters." };
    const taken = await this.find(slug);
    if (taken) return { error: "That name is already taken — log in instead." };
    const salt = randHex(16);
    const hash = await hashPassword(password, salt);
    const account: Account = { id: newId(), name: clean, salt, hash, friends: [], created: Date.now(), updated: Date.now() };
    this.send(accountTopic(account.id), account);
    this.send(indexTopic(slug), { id: account.id, name: clean });
    return { account };
  }

  async login(name: string, password: string): Promise<{ account?: Account; error?: string }> {
    const slug = slugName(name);
    if (!slug) return { error: "Type your username." };
    const found = await this.find(slug);
    if (!found) return { error: this.online ? "No account with that name yet — create one." : "Could not reach the login service. Check your connection." };
    const account = await this.load(found.id);
    if (!account) return { error: "That account could not be read. Try again." };
    const hash = await hashPassword(password, account.salt);
    if (hash !== account.hash) return { error: "Wrong password." };
    return { account };
  }

  close() {
    this.closed = true;
    this.waiters.forEach((w) => w.resolve(null));
    this.waiters.clear();
    this.transport.close();
  }
}
