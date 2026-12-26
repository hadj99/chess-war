/**
 * The look of the game, in three separate choices:
 *   world  – the place you play in (its own scenery, not just a colour)
 *   board  – the material of the 64 squares
 *   pieces  – the warriors themselves (palette + physical design)
 */

export type BoardId = "marble" | "obsidian" | "jade" | "ice" | "lava" | "paper" | "neon" | "oak";
export type WorldId = "dungeon" | "temple" | "void" | "forest" | "sky" | "volcano" | "glacier";
export type PieceStyle = "heroic" | "spiked" | "colossus" | "wisp" | "mech" | "chibi" | "shard";
export type PieceSetId =
  | "classic" | "gold" | "obsidian" | "crystal" | "jade" | "rose"
  | "bone" | "iron" | "astral" | "clockwork" | "chibi" | "prism";

export type Look = { board: BoardId; world: WorldId; pieces: PieceSetId };
/** Kept as an alias so older code keeps compiling. */
export type Theme = Look;

export const DEFAULT_LOOK: Look = { board: "marble", world: "dungeon", pieces: "classic" };
export const DEFAULT_THEME: Look = DEFAULT_LOOK;

export const BOARDS: Record<BoardId, { name: string; light: number; dark: number; rim: number; accent: number; floor: number; texture?: "marble" }> = {
  marble: { name: "Royal Marble", light: 0xd9c8a5, dark: 0x5b3a2c, rim: 0x2b160d, accent: 0xc8993a, floor: 0x191522, texture: "marble" },
  obsidian: { name: "Obsidian", light: 0x3c3f4a, dark: 0x16171d, rim: 0x0d0e12, accent: 0x8ea2ff, floor: 0x0b0c11 },
  jade: { name: "Jade Temple", light: 0xbfd8b8, dark: 0x2f5d4a, rim: 0x1d3a2e, accent: 0xe8d27a, floor: 0x14261f },
  ice: { name: "Frozen Lake", light: 0xd8ecf7, dark: 0x4a7fa5, rim: 0x2b4a63, accent: 0xa9e8ff, floor: 0x101b26 },
  lava: { name: "Lava Fields", light: 0xe8c9a0, dark: 0x5a1d14, rim: 0x2a0d09, accent: 0xff8a3d, floor: 0x1d0a07 },
  paper: { name: "Paper & Ink", light: 0xf1ead8, dark: 0x8a8577, rim: 0x4a463c, accent: 0x2b2b2b, floor: 0x2a2721 },
  neon: { name: "Neon Grid", light: 0x1b2340, dark: 0x0a0e1c, rim: 0x11182b, accent: 0x2ef2ff, floor: 0x05070f },
  oak: { name: "Old Oak", light: 0xe3c9a0, dark: 0x8a5a34, rim: 0x4a2c16, accent: 0xc9a227, floor: 0x22150c },
};

export type WorldDef = {
  name: string;
  blurb: string;
  bg: number; fog: number; sun: number; sky: number; ground: number; flame: number;
  /** which scenery the 3D engine builds around the board */
  scenery: WorldId;
};

export const WORLDS: Record<WorldId, WorldDef> = {
  dungeon: { name: "Torchlit Dungeon", blurb: "Stone vaults, iron braziers, dripping shadows.", bg: 0x0b0916, fog: 0x0b0916, sun: 0xffe9c8, sky: 0xbfd0ff, ground: 0x2a1a10, flame: 0xff9a2e, scenery: "dungeon" },
  temple: { name: "Sun Temple", blurb: "Gold columns and a burning sun disc above the sand.", bg: 0x1a1206, fog: 0x241a08, sun: 0xffd79a, sky: 0xffe3b0, ground: 0x3a2410, flame: 0xffc24d, scenery: "temple" },
  void: { name: "Astral Void", blurb: "Floating rock shards in a starless purple emptiness.", bg: 0x03040a, fog: 0x05060f, sun: 0xc9d6ff, sky: 0x6a7bff, ground: 0x0a0c1a, flame: 0x8f6bff, scenery: "void" },
  forest: { name: "Night Forest", blurb: "Tall pines, fireflies and moss under the board.", bg: 0x06110c, fog: 0x08170f, sun: 0xd9ffd0, sky: 0x8fffc4, ground: 0x12261a, flame: 0x7dff9e, scenery: "forest" },
  sky: { name: "Sky Court", blurb: "Clouds, marble terraces and open air.", bg: 0x0a1424, fog: 0x102036, sun: 0xffffff, sky: 0xa8d8ff, ground: 0x1b3350, flame: 0xfff1b0, scenery: "sky" },
  volcano: { name: "Volcano Core", blurb: "Cracked basalt, lava rivers and ash in the air.", bg: 0x140603, fog: 0x1d0805, sun: 0xffb27a, sky: 0xff7a3a, ground: 0x2b0d06, flame: 0xff4f13, scenery: "volcano" },
  glacier: { name: "Glacier Cave", blurb: "Blue ice spires, snowfall and frozen echoes.", bg: 0x08131d, fog: 0x0d1e2c, sun: 0xeaf7ff, sky: 0xa9dcff, ground: 0x14293a, flame: 0x9fe8ff, scenery: "glacier" },
};

/** Legacy names used by older modules. */
export const BOARD_THEMES = BOARDS;
export const WORLD_THEMES = WORLDS;
export type BoardThemeId = BoardId;
export type WorldThemeId = WorldId;

export type PieceSet = {
  name: string;
  style: PieceStyle;
  wBody: number; wAccent: number; wGlow: number;
  bBody: number; bAccent: number; bGlow: number;
};

export const PIECE_SETS: Record<PieceSetId, PieceSet> = {
  classic: { name: "Classic Warriors", style: "heroic", wBody: 0xcdbb95, wAccent: 0xd9a93c, wGlow: 0x54d8ff, bBody: 0x2c2833, bAccent: 0x9a3b2c, bGlow: 0xff3b2f },
  gold: { name: "Golden Legion", style: "heroic", wBody: 0xf0d48a, wAccent: 0xffb01f, wGlow: 0xffe6a0, bBody: 0x3d2a16, bAccent: 0xb8791f, bGlow: 0xffa62b },
  obsidian: { name: "Obsidian Guard", style: "colossus", wBody: 0x9aa3b2, wAccent: 0x5a6474, wGlow: 0x9fd8ff, bBody: 0x14161c, bAccent: 0x2b3040, bGlow: 0xff5a3d },
  crystal: { name: "Crystal Court", style: "shard", wBody: 0xdfe9ff, wAccent: 0x9fc3ff, wGlow: 0xa9e8ff, bBody: 0x2a2340, bAccent: 0x7a5cff, bGlow: 0xc48bff },
  jade: { name: "Jade Order", style: "heroic", wBody: 0xd7ecd8, wAccent: 0x7fc79b, wGlow: 0x9dffcf, bBody: 0x14321f, bAccent: 0x2f6b45, bGlow: 0x64ff9a },
  rose: { name: "Rose & Steel", style: "heroic", wBody: 0xefd6e2, wAccent: 0xd98fb3, wGlow: 0xffb6d5, bBody: 0x241a20, bAccent: 0x6b2f45, bGlow: 0xff5c92 },

  // ---- six new physical designs ----
  bone: { name: "Bone Legion", style: "spiked", wBody: 0xe8e2d2, wAccent: 0x9c7b4a, wGlow: 0xfff0c0, bBody: 0x2f2a26, bAccent: 0x7a5f3c, bGlow: 0xff6a4a },
  iron: { name: "Iron Colossus", style: "colossus", wBody: 0xb7bec9, wAccent: 0x6c7686, wGlow: 0x8fe4ff, bBody: 0x1b1f26, bAccent: 0x3a4452, bGlow: 0xff7040 },
  astral: { name: "Astral Wisp", style: "wisp", wBody: 0xd9f0ff, wAccent: 0x8f9dff, wGlow: 0x8ff6ff, bBody: 0x1a1830, bAccent: 0x4a3f8a, bGlow: 0xd08bff },
  clockwork: { name: "Clockwork", style: "mech", wBody: 0xd7a86a, wAccent: 0x8a5a2a, wGlow: 0xffd27a, bBody: 0x2a2018, bAccent: 0x6a4a24, bGlow: 0xff9a3a },
  chibi: { name: "Chibi Knights", style: "chibi", wBody: 0xf4e3cf, wAccent: 0xe2a0a0, wGlow: 0xffd6e8, bBody: 0x333046, bAccent: 0x8a6a9a, bGlow: 0xb98bff },
  prism: { name: "Prism Shards", style: "shard", wBody: 0xe8f7ff, wAccent: 0x63e2ff, wGlow: 0x7ff6ff, bBody: 0x241436, bAccent: 0xc045ff, bGlow: 0xff5cf0 },
};

const KEY = "bc-theme";

const valid = (l: Partial<Look>): Look | null => {
  if (l.board && BOARDS[l.board] && l.world && WORLDS[l.world] && l.pieces && PIECE_SETS[l.pieces]) {
    return { board: l.board, world: l.world, pieces: l.pieces };
  }
  return null;
};

export function loadLook(): Look {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      // migrate the very first ids ("royal" board, "royal" hint) to the new names
      const t = JSON.parse(raw) as Partial<Look> & { board?: string };
      const oldBoard = t.board as string | undefined;
      const patched = { ...t, board: (oldBoard === "royal" ? "marble" : oldBoard) as Look["board"] } as Partial<Look>;
      const ok = valid(patched);
      if (ok) return ok;
    }
  } catch { /* ignore */ }
  return DEFAULT_LOOK;
}

export const loadTheme = loadLook;

export function saveLook(look: Look) {
  try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* ignore */ }
}
export const saveTheme = saveLook;
