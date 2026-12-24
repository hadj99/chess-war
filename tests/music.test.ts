import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { SFX_FILES } from "../src/audio";
import { BLEACH_TRACKS, getTrack, trackURL } from "../src/music";

test("Bleach soundtrack options are unique official video IDs with a stable default", () => {
  assert.equal(BLEACH_TRACKS.length, 7);
  assert.equal(new Set(BLEACH_TRACKS.map((track) => track.id)).size, BLEACH_TRACKS.length);
  assert.equal(new Set(BLEACH_TRACKS.map((track) => track.video)).size, BLEACH_TRACKS.length);
  assert.equal(getTrack("unknown").id, "treachery");
  assert.equal(getTrack("number-one").title, "Number One (Vocal)");
  for (const track of BLEACH_TRACKS) {
    assert.match(track.video, /^[A-Za-z0-9_-]{11}$/);
    assert.equal(trackURL(track), `https://www.youtube.com/watch?v=${track.video}`);
  }
});

test("all combat samples are bundled and are valid OGG containers", async () => {
  assert.equal(SFX_FILES.length, 22);
  for (const name of SFX_FILES) {
    const data = await readFile(new URL(`../public/audio/sfx/${name}.ogg`, import.meta.url));
    assert.equal(data.subarray(0, 4).toString(), "OggS", name);
    assert.ok(data.length > 1000, name);
  }
});
