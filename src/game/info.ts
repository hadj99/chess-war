export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";
export type Color = "w" | "b";

export const PIECES: Record<PieceType, {
  name: string; icon: string; points: number; how: string; tip: string; weapon: string; attack: string; death: string;
}> = {
  p: { name: "Pawn", icon: "♟", points: 100, how: "Moves 1 square forward (2 from its start). Captures 1 square diagonally forward.", tip: "Reach the far side to promote into a Queen!", weapon: "Spear & Shield", attack: "Phalanx Skewer", death: "Helmet flies off and the body spins out" },
  n: { name: "Knight", icon: "♞", points: 300, how: "Moves in an L shape: 2 squares one way, then 1 sideways. Can jump over pieces.", tip: "Great at forks: attacking two pieces at once.", weapon: "Jousting Lance", attack: "Sky-Dive Impale", death: "Rears up, the horse head is severed" },
  b: { name: "Bishop", icon: "♝", points: 300, how: "Slides diagonally any distance. Always stays on the same color.", tip: "Loves long, open diagonals.", weapon: "Arcane Staff", attack: "Heaven's Judgement", death: "Mitre splits and the soul ascends" },
  r: { name: "Rook", icon: "♜", points: 500, how: "Slides in straight lines: up, down, left or right, any distance.", tip: "Put rooks on open files. Used for castling.", weapon: "Siege Cannon", attack: "Castle Bombardment", death: "Crumbles brick by brick" },
  q: { name: "Queen", icon: "♛", points: 900, how: "Slides straight or diagonally any distance. Your strongest piece!", tip: "Don't bring her out too early.", weapon: "Twin Moon Blades", attack: "Thousand Cuts", death: "Frozen into crystal and shattered" },
  k: { name: "King", icon: "♚", points: 0, how: "Moves 1 square in any direction. Can castle. Must never stay in check.", tip: "Keep him safe: castle early.", weapon: "Sunforged Greatsword", attack: "Royal Execution", death: "Crown falls, he topples and erupts" },
};

export const LEVELS = [
  { name: "Peasant", desc: "Makes lots of mistakes" },
  { name: "Squire", desc: "Still learning" },
  { name: "Soldier", desc: "Sees simple captures" },
  { name: "Knight", desc: "Rarely hangs pieces" },
  { name: "Captain", desc: "Plans ahead" },
  { name: "Warlord", desc: "Tactical and sharp" },
  { name: "Archmage", desc: "Very strong" },
  { name: "Dragon King", desc: "Merciless" },
];

const read = (k: string) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
const readFlag = (k: string, dflt: boolean) => { try { const v = localStorage.getItem(k); return v === null ? dflt : v === "1"; } catch { return dflt; } };
const writeFlag = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch { /* storage unavailable */ } };
const write = (k: string, v: number) => { try { localStorage.setItem(k, String(v)); } catch { /* storage unavailable */ } };

export const store = {
  highScore: () => read("bc-high"),
  setHighScore: (v: number) => { if (v > read("bc-high")) write("bc-high", v); },
  unlocked: () => Math.max(1, read("bc-unlocked")),
  unlock: (l: number) => { if (l > read("bc-unlocked")) write("bc-unlocked", Math.min(l, LEVELS.length)); },
  /** Check / danger warnings. Off = the game never warns you (or your opponent) that a check is coming. */
  spoilers: () => readFlag("bc-spoilers", true),
  setSpoilers: (v: boolean) => writeFlag("bc-spoilers", v),
  /** No draws: play on until checkmate / until the enemy has nothing left. */
  noDraw: () => readFlag("bc-nodraw", true),
  setNoDraw: (v: boolean) => writeFlag("bc-nodraw", v),
};
