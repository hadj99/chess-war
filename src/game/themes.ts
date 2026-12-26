/** Visual themes: board look, world/room look, and piece materials. */

export type BoardThemeId = "royal" | "obsidian" | "jade" | "ice" | "lava" | "paper";
export type WorldThemeId = "dungeon" | "temple" | "void" | "forest" | "sky";
export type PieceSetId = "classic" | "gold" | "obsidian" | "crystal" | "jade" | "rose";

export type Theme = { board: BoardThemeId; world: WorldThemeId; pieces: PieceSetId };

export const DEFAULT_THEME: Theme = { board: "royal", world: "dungeon", pieces: "classic" };

export const BOARD_THEMES: Record<BoardThemeId, { name: string; light: number; dark: number; rim: number; accent: number; floor: number }> = {
  royal: { name: "Royal Marble", light: 0xd9c8a5, dark: 0x5b3a2c, rim: 0x2b160d, accent: 0xc8993a, floor: 0x191522 },
  obsidian: { name: "Obsidian", light: 0x3c3f4a, dark: 0x16171d, rim: 0x0d0e12, accent: 0x8ea2ff, floor: 0x0b0c11 },
  jade: { name: "Jade Temple", light: 0xbfd8b8, dark: 0x2f5d4a, rim: 0x1d3a2e, accent: 0xe8d27a, floor: 0x14261f },
  ice: { name: "Frozen Lake", light: 0xd8ecf7, dark: 0x4a7fa5, rim: 0x2b4a63, accent: 0xa9e8ff, floor: 0x101b26 },
  lava: { name: "Lava Fields", light: 0xe8c9a0, dark: 0x5a1d14, rim: 0x2a0d09, accent: 0xff8a3d, floor: 0x1d0a07 },
  paper: { name: "Paper & Ink", light: 0xf1ead8, dark: 0x8a8577, rim: 0x4a463c, accent: 0x2b2b2b, floor: 0x2a2721 },
};

export const WORLD_THEMES: Record<WorldThemeId, { name: string; bg: number; fog: number; sun: number; sky: number; ground: number; flame: number }> = {
  dungeon: { name: "Dungeon", bg: 0x0b0916, fog: 0x0b0916, sun: 0xffe9c8, sky: 0xbfd0ff, ground: 0x2a1a10, flame: 0xff9a2e },
  temple: { name: "Sun Temple", bg: 0x1a1206, fog: 0x241a08, sun: 0xffd79a, sky: 0xffe3b0, ground: 0x3a2410, flame: 0xffc24d },
  void: { name: "Void", bg: 0x03040a, fog: 0x05060f, sun: 0xc9d6ff, sky: 0x6a7bff, ground: 0x0a0c1a, flame: 0x8f6bff },
  forest: { name: "Night Forest", bg: 0x06110c, fog: 0x08170f, sun: 0xd9ffd0, sky: 0x8fffc4, ground: 0x12261a, flame: 0x7dff9e },
  sky: { name: "Sky Court", bg: 0x0a1424, fog: 0x102036, sun: 0xffffff, sky: 0xa8d8ff, ground: 0x1b3350, flame: 0xfff1b0 },
};

export const PIECE_SETS: Record<PieceSetId, { name: string; wBody: number; wAccent: number; wGlow: number; bBody: number; bAccent: number; bGlow: number }> = {
  classic: { name: "Classic", wBody: 0xcdbb95, wAccent: 0xd9a93c, wGlow: 0x54d8ff, bBody: 0x2c2833, bAccent: 0x9a3b2c, bGlow: 0xff3b2f },
  gold: { name: "Golden", wBody: 0xf0d48a, wAccent: 0xffb01f, wGlow: 0xffe6a0, bBody: 0x3d2a16, bAccent: 0xb8791f, bGlow: 0xffa62b },
  obsidian: { name: "Obsidian", wBody: 0x9aa3b2, wAccent: 0x5a6474, wGlow: 0x9fd8ff, bBody: 0x14161c, bAccent: 0x2b3040, bGlow: 0xff5a3d },
  crystal: { name: "Crystal", wBody: 0xdfe9ff, wAccent: 0x9fc3ff, wGlow: 0xa9e8ff, bBody: 0x2a2340, bAccent: 0x7a5cff, bGlow: 0xc48bff },
  jade: { name: "Jade", wBody: 0xd7ecd8, wAccent: 0x7fc79b, wGlow: 0x9dffcf, bBody: 0x14321f, bAccent: 0x2f6b45, bGlow: 0x64ff9a },
  rose: { name: "Rose & Steel", wBody: 0xefd6e2, wAccent: 0xd98fb3, wGlow: 0xffb6d5, bBody: 0x241a20, bAccent: 0x6b2f45, bGlow: 0xff5c92 },
};

const KEY = "bc-theme";

export function loadTheme(): Theme {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const t = JSON.parse(raw) as Partial<Theme>;
      if (t.board && BOARD_THEMES[t.board] && t.world && WORLD_THEMES[t.world] && t.pieces && PIECE_SETS[t.pieces]) {
        return { board: t.board, world: t.world, pieces: t.pieces };
      }
    }
  } catch { /* ignore */ }
  return DEFAULT_THEME;
}

export function saveTheme(theme: Theme) {
  try { localStorage.setItem(KEY, JSON.stringify(theme)); } catch { /* ignore */ }
}
