import assert from "node:assert/strict";
import test from "node:test";
import { askCoach, LESSONS, TOPICS } from "../src/game/coach";
import { DICTIONARY, CATEGORIES, searchDictionary } from "../src/game/glossary";
import { BOARDS, PIECE_SETS, WORLDS } from "../src/game/themes";
import { hashPassword, slugName } from "../src/game/auth";

test("the coach answers a direct question about a piece", () => {
  const a = askCoach("how does the knight move?");
  assert.match(a.title.toLowerCase(), /knight/);
  assert.match(a.body.toLowerCase(), /l/);
  assert.ok(a.suggestions.length > 0);
});

test("the coach understands tactics questions", () => {
  assert.match(askCoach("what is a pin").title.toLowerCase(), /pin/);
  assert.match(askCoach("why do I keep losing pieces").body.toLowerCase(), /hanging|undefended/);
  assert.match(askCoach("how do I checkmate someone").title.toLowerCase(), /mate/);
});

test("the coach never leaves an answer empty", () => {
  for (const q of ["", "   ", "quantum opening", "castling"]) {
    const a = askCoach(q);
    assert.ok(a.body.length > 40, `empty answer for ${JSON.stringify(q)}`);
    assert.ok(a.suggestions.length > 0);
  }
});

test("the course has lessons with steps", () => {
  assert.ok(LESSONS.length >= 10);
  for (const l of LESSONS) assert.ok(l.steps.length >= 3, l.title);
  assert.ok(TOPICS.length >= 25);
});

test("the dictionary is detailed and searchable", () => {
  assert.ok(DICTIONARY.length >= 100);
  assert.equal(new Set(DICTIONARY.map((e) => `${e.cat}:${e.term}`)).size, DICTIONARY.length);
  for (const e of DICTIONARY) assert.ok(e.def.length > 20, e.term);
  for (const c of CATEGORIES) assert.ok(DICTIONARY.some((e) => e.cat === c), c);

  assert.ok(searchDictionary("pin", "Tactics").some((e) => e.term === "Pin"));
  assert.ok(searchDictionary("en passant", "All").some((e) => e.term === "En passant"));
  assert.equal(searchDictionary("zzzzz", "All").length, 0);
  assert.ok(searchDictionary("", "Endgame").every((e) => e.cat === "Endgame"));
});

test("looks: seven worlds, eight boards, twelve piece designs", () => {
  assert.equal(Object.keys(WORLDS).length, 7);
  assert.equal(Object.keys(BOARDS).length, 8);
  assert.equal(Object.keys(PIECE_SETS).length, 12);
  const styles = new Set(Object.values(PIECE_SETS).map((s) => s.style));
  assert.ok(styles.size >= 6, "six different physical designs");
  for (const w of Object.values(WORLDS)) assert.ok(w.name && w.blurb);
});

test("passwords are salted and stretched, and never stored raw", async () => {
  const a = await hashPassword("hunter2", "salt-a");
  const b = await hashPassword("hunter2", "salt-b");
  const c = await hashPassword("hunter2", "salt-a");
  assert.notEqual(a, b, "different salts give different digests");
  assert.equal(a, c, "same salt and password reproduce the digest");
  assert.ok(!a.includes("hunter2"));
  assert.ok(a.length >= 32);
});

test("usernames are normalised for the account index", () => {
  assert.equal(slugName("  Hadj 99 "), "hadj99");
  assert.equal(slugName("Ünïcode!"), "ncode");
});
