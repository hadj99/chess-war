import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import { mockBroker } from "./mock-broker";

const base = process.env.BATTLE_URL || "http://127.0.0.1:5173";
const mode = process.env.BATTLE_TEST || "all";
const broker = await mockBroker();
const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors: string[] = [];
await mkdir("test-results", { recursive: true });

async function context(mobile = true) {
  const c = await browser.newContext({ viewport: mobile ? { width: 320, height: 480 } : { width: 900, height: 700 }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  await c.addInitScript({ content: `(() => {
    const Native = window.WebSocket; window.WebSocket = class extends Native { constructor(_url, protocols) { super(${JSON.stringify(broker.url)}, protocols); } };
    window.requestAnimationFrame = (callback) => window.setTimeout(() => callback(performance.now()), 200); window.cancelAnimationFrame = (id) => window.clearTimeout(id);
    window.__sfxRequests = []; window.__sfxStarts = 0; const nativeFetch = window.fetch; window.fetch = function(input, init) { const url = typeof input === 'string' ? input : input.url || String(input); if (url.includes('/audio/sfx/')) window.__sfxRequests.push(url); return nativeFetch.call(this, input, init); };
    const nativeStart = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function(...args) { window.__sfxStarts++; return nativeStart.apply(this, args); };
    window.__yt = { calls: [], volume: 0 }; window.YT = { Player: class { constructor(element, options) { this.options = options; this.video = options.videoId; this.frame = document.createElement('iframe'); this.frame.src = 'about:blank'; this.frame.title = 'Mock official YouTube player'; element.replaceWith(this.frame); window.__yt.player = this; window.__yt.calls.push(['create', this.video]); setTimeout(() => options.events.onReady?.(), 0); } playVideo() { window.__yt.calls.push(['play', this.video]); this.options.events.onStateChange?.({ data: 1 }); } pauseVideo() { window.__yt.calls.push(['pause', this.video]); this.options.events.onStateChange?.({ data: 2 }); } cueVideoById(video) { this.video = video; window.__yt.calls.push(['cue', video]); this.options.events.onStateChange?.({ data: 5 }); } loadVideoById(video) { this.video = video; window.__yt.calls.push(['load', video]); this.options.events.onStateChange?.({ data: 1 }); } seekTo(value) { window.__yt.calls.push(['seek', value]); } setVolume(value) { window.__yt.volume = value; } mute() { window.__yt.calls.push(['mute']); } unMute() { window.__yt.calls.push(['unmute']); } getIframe() { return this.frame; } destroy() { this.frame.remove(); } } };
  })();` });
  const p = await c.newPage();
  p.on("pageerror", (e) => { errors.push(e.message); console.error("PAGE ERROR", e.stack || e.message); });
  p.on("console", (m) => { if (m.type() === "error") console.error("BROWSER", m.text()); });
  if (process.env.DEBUG_BROWSER) p.on("websocket", (ws) => { console.log("WS", ws.url()); ws.on("socketerror", (e) => console.log("WS ERROR", e)); ws.on("close", () => console.log("WS CLOSE", ws.url())); });
  return p;
}

try {
  if (mode === "audio") {
    const page = await context(true);
    await page.goto(base);
    await page.getByRole("button", { name: /Phone/ }).click();
    const tracks = page.getByRole("combobox", { name: "Bleach soundtrack" });
    await expect(tracks).toHaveValue("treachery");
    await expect(tracks.locator("option")).toHaveCount(7);
    await expect.poll(() => page.evaluate(() => (window as typeof window & { __yt?: { calls: unknown[] } }).__yt?.calls.some((call) => Array.isArray(call) && call[0] === "play"))).toBe(true);
    await tracks.selectOption("number-one");
    await expect.poll(() => page.evaluate(() => (window as typeof window & { __yt?: { calls: unknown[] } }).__yt?.calls.some((call) => Array.isArray(call) && call[0] === "load" && call[1] === "9xya0oO5WgA"))).toBe(true);
    await page.getByRole("button", { name: "Pause music" }).click();
    await expect.poll(() => page.evaluate(() => (window as typeof window & { __yt?: { calls: unknown[] } }).__yt?.calls.some((call) => Array.isArray(call) && call[0] === "pause"))).toBe(true);
    await page.getByRole("button", { name: "Play music" }).click();
    await page.getByRole("button", { name: "Open music player" }).click();
    await expect(page.getByRole("region", { name: "Bleach music player" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open on YouTube" })).toHaveAttribute("href", "https://www.youtube.com/watch?v=9xya0oO5WgA");
    await page.getByRole("button", { name: "Minimize music player" }).click();
    await expect(page.getByTestId("music-player")).toBeHidden();
    await page.reload();
    await page.getByRole("button", { name: /Phone/ }).click();
    await expect(page.getByRole("combobox", { name: "Bleach soundtrack" })).toHaveValue("number-one");
    await page.context().close();
    console.log("Bleach selection, playback controls, player, and preference persistence passed");
  }

  if (mode === "gallery" || mode === "all") {
  const gallery = await context(true);
  await gallery.goto(base);
  await gallery.getByRole("button", { name: /Phone/ }).click();
  await gallery.getByRole("button", { name: /Kill Gallery/ }).click();
  await expect(gallery.getByRole("heading", { name: "Kill Gallery" })).toBeVisible();
  for (const [attacker, victim] of [["King", "Queen"], ["Rook", "Bishop"], ["Bishop", "Knight"], ["Knight", "Pawn"], ["Queen", "King"], ["Pawn", "Rook"]]) {
    console.log("Gallery", attacker, victim);
    await gallery.getByText("Attacker", { exact: true }).locator("..").getByTitle(attacker).click();
    await gallery.getByText("Victim", { exact: true }).locator("..").getByTitle(victim).click();
    const fight = gallery.getByRole("button", { name: /FIGHT!/ });
    await fight.click();
    await expect(gallery.locator(".banner")).toBeVisible();
    await gallery.keyboard.press("f");
    await expect(fight).toBeEnabled({ timeout: 45000 });
  }
  if (process.env.BATTLE_SCREENSHOT) await gallery.screenshot({ path: "test-results/gallery.png" });
  for (const name of ["draw", "slash", "whoosh", "metal", "shield", "hit", "death", "fall", "glass", "crack", "rock", "cannon", "boom", "charge", "riser", "lightning", "magic", "ice", "fire", "neigh"]) {
    const sound = await gallery.request.get(`${base}/audio/sfx/${name}.ogg`);
    assert.equal(sound.status(), 200, name); assert.equal((await sound.body()).subarray(0, 4).toString(), "OggS", name);
  }
  const played = await gallery.evaluate(() => (window as typeof window & { __sfxStarts?: number }).__sfxStarts || 0);
  assert.ok(played > 20, `Expected combat audio to play, got ${played} buffer starts`);
  await gallery.context().close();
  console.log("Gallery and bundled combat sounds passed");
  }

  if (mode === "online" || mode === "all") {
  const host = await context();
  await host.goto(base);
  await host.getByRole("button", { name: /Phone/ }).click();
  await host.getByRole("button", { name: /Online/ }).click();
  await host.getByRole("button", { name: /Create a room/ }).click();
  const code = (await host.getByTestId("room-code").innerText()).trim();
  console.log("Created room", code);
  assert.match(code, /^[A-Z0-9]{6}$/);
  const guest = await context();
  await guest.goto(`${base}/?room=${code}`);
  console.log("Guest opened invite");
  try { await expect(host.getByText("Online Duel", { exact: true })).toBeVisible({ timeout: 15000 }); } catch (e) { console.log("HOST", await host.locator("body").innerText()); console.log("GUEST", await guest.locator("body").innerText()); throw e; }
  await expect(guest.getByText("Online Duel", { exact: true })).toBeVisible({ timeout: 15000 });
  console.log("Both games started");
  await expect(host.getByText(/Room .*Connected/)).toBeVisible();
  await expect(guest.getByText(/Room .*Connected/)).toBeVisible();
  console.log("Both connected");
  await host.keyboard.press("ArrowUp"); await host.keyboard.press("Enter"); await host.keyboard.press("ArrowUp"); await host.keyboard.press("ArrowUp"); await host.keyboard.press("Enter");
  console.log("Host move sent");
  await expect(host.getByTestId("move-history")).toHaveText("e4", { timeout: 15000 });
  await expect(guest.getByTestId("move-history")).toHaveText("e4", { timeout: 15000 });
  console.log("Guest saw host move");
  await guest.keyboard.press("ArrowUp"); await guest.keyboard.press("Enter"); await guest.keyboard.press("ArrowUp"); await guest.keyboard.press("ArrowUp"); await guest.keyboard.press("Enter");
  await expect(host.getByTestId("move-history")).toHaveText("e4 e5", { timeout: 15000 });
  await expect(guest.getByTestId("move-history")).toHaveText("e4 e5", { timeout: 15000 });
  console.log("Both moves synchronized");
  if (process.env.BATTLE_SCREENSHOT) await host.screenshot({ path: "test-results/online.png" });
  }
  assert.deepEqual(errors, []);
  console.log(`Browser checks passed (${mode}).`);
} catch (error) { console.error("Collected page errors", errors); throw error; } finally { await browser.close(); await broker.close(); }
