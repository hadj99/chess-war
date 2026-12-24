import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import { mockBroker } from "./mock-broker";

const base = process.env.BATTLE_URL || "http://127.0.0.1:5173";
const broker = await mockBroker();
const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors: string[] = [];
await mkdir("test-results", { recursive: true });

async function context(mobile = true) {
  const c = await browser.newContext({ viewport: mobile ? { width: 320, height: 480 } : { width: 900, height: 700 }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  await c.addInitScript({ content: `(() => { const Native = window.WebSocket; window.WebSocket = class extends Native { constructor(_url, protocols) { super(${JSON.stringify(broker.url)}, protocols); } }; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.playedAudio = this.src; return play.call(this); }; window.requestAnimationFrame = (callback) => window.setTimeout(() => callback(performance.now()), 200); window.cancelAnimationFrame = (id) => window.clearTimeout(id); })();` });
  const p = await c.newPage();
  p.on("pageerror", (e) => { errors.push(e.message); console.error("PAGE ERROR", e.stack || e.message); });
  p.on("console", (m) => { if (m.type() === "error") console.error("BROWSER", m.text()); });
  if (process.env.DEBUG_BROWSER) p.on("websocket", (ws) => { console.log("WS", ws.url()); ws.on("socketerror", (e) => console.log("WS ERROR", e)); ws.on("close", () => console.log("WS CLOSE", ws.url())); });
  return p;
}

try {
  if (process.env.BATTLE_TEST !== "online") {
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
  const track = await gallery.request.get(`${base}/audio/the-rise-of-heroes.mp3`);
  assert.equal(track.status(), 200); assert.ok((await track.body()).length > 1000000);
  assert.match(await gallery.evaluate(() => (window as typeof window & { playedAudio?: string }).playedAudio || ""), /the-rise-of-heroes\.mp3/);
  await gallery.context().close();
  console.log("Gallery and music passed");
  }

  if (process.env.BATTLE_TEST !== "gallery") {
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
  console.log("Browser checks passed: six kill animations, licensed music, and synchronized moves on two phone contexts.");
} catch (error) { console.error("Collected page errors", errors); throw error; } finally { await browser.close(); await broker.close(); }
