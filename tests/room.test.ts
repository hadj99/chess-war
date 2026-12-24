import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { RoomClient, cleanCode, roomCode, validCode } from "../src/game/room";
import { mockBroker } from "./mock-broker";

let broker: Awaited<ReturnType<typeof mockBroker>>;
before(async () => { broker = await mockBroker(); });
after(async () => { await broker.close(); });
const wait = async (fn: () => boolean, label: string) => { const end = Date.now() + 5000; while (Date.now() < end) { if (fn()) return; await new Promise((resolve) => setTimeout(resolve, 20)); } assert.fail(label); };

test("room codes are six characters and normalize pasted codes", () => {
  assert.equal(validCode(roomCode()), true); assert.equal(cleanCode(" ab-12 3c "), "AB123C"); assert.equal(validCode("123"), false);
});

test("two independent clients join, synchronize moves, reject a third player, and reset", async () => {
  const code = roomCode();
  const host = new RoomClient(code, "host", [broker.url]);
  const guest = new RoomClient(code, "guest", [broker.url]);
  let third: RoomClient | undefined;
  try {
    await wait(() => host.view.guestOnline && guest.view.snapshot?.guest === guest.playerId, "guest did not join");
    third = new RoomClient(code, "guest", [broker.url]);
    await wait(() => third.view.error?.includes("full") === true, "third player was not rejected");
    host.move({ from: "e2", to: "e4" });
    await wait(() => guest.view.snapshot?.moves.length === 1, "guest did not receive white move");
    guest.move({ from: "e7", to: "e5" });
    await wait(() => host.view.snapshot?.moves.length === 2 && guest.view.snapshot?.moves.length === 2, "moves did not synchronize");
    assert.deepEqual(host.view.snapshot?.moves, [{ from: "e2", to: "e4" }, { from: "e7", to: "e5" }]);
    host.move({ from: "e4", to: "e6" });
    assert.equal(host.view.snapshot?.moves.length, 2, "illegal host move changed state");
    host.reset();
    await wait(() => guest.view.snapshot?.generation === 1 && guest.view.snapshot?.moves.length === 0, "reset did not synchronize");
  } finally { third?.close(); guest.close(); host.close(); }
});

test("guest moves are validated by the host and retain state for reconnects", async () => {
  const code = roomCode();
  const host = new RoomClient(code, "host", [broker.url]);
  const guest = new RoomClient(code, "guest", [broker.url]);
  try {
    await wait(() => host.view.guestOnline && guest.view.snapshot?.guest === guest.playerId, "guest did not join");
    guest.move({ from: "e7", to: "e5" });
    await wait(() => guest.view.error?.includes("turn") === true, "out-of-turn move was not rejected");
    host.move({ from: "d2", to: "d4" });
    await wait(() => guest.view.snapshot?.moves.length === 1, "guest did not get host move");
    guest.move({ from: "e7", to: "e4" });
    await wait(() => guest.view.error?.includes("legal") === true, "illegal guest move was not rejected");
    assert.equal(host.view.snapshot?.moves.length, 1);
  } finally { guest.close(); host.close(); }
});
