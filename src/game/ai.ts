// Small, fast chess engine (0x88 board) used by the bot and the hint button.

type Move = { from: number; to: number; promo: number; flag: number; score: number };
type State = { board: Int8Array; side: number; castle: number; ep: number; kings: [number, number] };

const VAL = [0, 100, 320, 330, 500, 900, 0];
const KNIGHT = [-33, -31, -18, -14, 14, 18, 31, 33];
const KINGD = [-17, -16, -15, -1, 1, 15, 16, 17];
const BISHOPD = [-17, -15, 15, 17];
const ROOKD = [-16, -1, 1, 16];

// piece-square tables, from white's view, a8 first
const PST: number[][] = [
  [],
  [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
];
const KING_END = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];

const sqName = (s: number) => "abcdefgh"[s & 7] + ((s >> 4) + 1);
const sqIdx = (n: string) => (Number(n[1]) - 1) * 16 + (n.charCodeAt(0) - 97);

function parse(fen: string): State {
  const [pos, side, castle, ep] = fen.split(" ");
  const board = new Int8Array(128);
  const kings: [number, number] = [0, 0];
  pos.split("/").forEach((row, i) => {
    let f = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") { f += Number(ch); continue; }
      const t = "pnbrqk".indexOf(ch.toLowerCase()) + 1;
      const white = ch !== ch.toLowerCase();
      const sq = (7 - i) * 16 + f;
      board[sq] = white ? t : -t;
      if (t === 6) kings[white ? 0 : 1] = sq;
      f++;
    }
  });
  let c = 0;
  if (castle.includes("K")) c |= 1;
  if (castle.includes("Q")) c |= 2;
  if (castle.includes("k")) c |= 4;
  if (castle.includes("q")) c |= 8;
  return { board, side: side === "w" ? 1 : -1, castle: c, ep: ep === "-" ? -1 : sqIdx(ep), kings };
}

function attacked(s: State, sq: number, by: number): boolean {
  const b = s.board;
  for (const d of [by > 0 ? -15 : 15, by > 0 ? -17 : 17]) {
    const t = sq + d;
    if (!(t & 0x88) && b[t] === by) return true;
  }
  for (const d of KNIGHT) { const t = sq + d; if (!(t & 0x88) && b[t] === 2 * by) return true; }
  for (const d of KINGD) { const t = sq + d; if (!(t & 0x88) && b[t] === 6 * by) return true; }
  for (const d of BISHOPD) {
    let t = sq + d;
    while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === 3 * by || p === 5 * by) return true; break; } t += d; }
  }
  for (const d of ROOKD) {
    let t = sq + d;
    while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === 4 * by || p === 5 * by) return true; break; } t += d; }
  }
  return false;
}

function generate(s: State, capturesOnly: boolean): Move[] {
  const out: Move[] = [];
  const b = s.board, us = s.side;
  const add = (from: number, to: number, flag = 0) => {
    const p = Math.abs(b[from]);
    const victim = flag === 1 ? 1 : Math.abs(b[to]);
    const score = victim ? 10000 + VAL[victim] * 10 - VAL[p] : 0;
    if (p === 1 && (to >> 4 === 7 || to >> 4 === 0)) {
      for (const pr of [5, 2, 4, 3]) out.push({ from, to, promo: pr, flag, score: score + 9000 + pr });
    } else out.push({ from, to, promo: 0, flag, score });
  };
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const p = b[sq];
    if (p * us <= 0) continue;
    const t = Math.abs(p);
    if (t === 1) {
      const fwd = 16 * us;
      const one = sq + fwd;
      const promoting = one >> 4 === 7 || one >> 4 === 0;
      if (!(one & 0x88) && !b[one] && (!capturesOnly || promoting)) {
        add(sq, one);
        const two = one + fwd;
        if (sq >> 4 === (us > 0 ? 1 : 6) && !b[two] && !capturesOnly) add(sq, two, 3);
      }
      for (const d of [fwd - 1, fwd + 1]) {
        const to = sq + d;
        if (to & 0x88) continue;
        if (b[to] * us < 0) add(sq, to);
        else if (to === s.ep) add(sq, to, 1);
      }
    } else if (t === 2 || t === 6) {
      for (const d of t === 2 ? KNIGHT : KINGD) {
        const to = sq + d;
        if (to & 0x88 || b[to] * us > 0 || (capturesOnly && !b[to])) continue;
        add(sq, to);
      }
      if (t === 6 && !capturesOnly) {
        const home = us > 0 ? 4 : 116;
        const bits = us > 0 ? [1, 2] : [4, 8];
        if (sq === home && !attacked(s, home, -us)) {
          if (s.castle & bits[0] && !b[home + 1] && !b[home + 2] && b[home + 3] === 4 * us && !attacked(s, home + 1, -us)) add(sq, home + 2, 2);
          if (s.castle & bits[1] && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === 4 * us && !attacked(s, home - 1, -us)) add(sq, home - 2, 2);
        }
      }
    } else {
      const dirs = t === 3 ? BISHOPD : t === 4 ? ROOKD : KINGD;
      for (const d of dirs) {
        let to = sq + d;
        while (!(to & 0x88)) {
          if (b[to] * us > 0) break;
          if (!capturesOnly || b[to]) add(sq, to);
          if (b[to]) break;
          to += d;
        }
      }
    }
  }
  return out;
}

const CASTLE_MASK: Record<number, number> = { 0: ~2, 4: ~3, 7: ~1, 112: ~8, 116: ~12, 119: ~4 };

// returns undo closure, or null if the move leaves own king in check
function make(s: State, m: Move): (() => void) | null {
  const b = s.board, us = s.side;
  const piece = b[m.from];
  let capSq = m.to;
  if (m.flag === 1) capSq = m.to - 16 * us;
  const captured = b[capSq];
  const { castle, ep } = s;
  const k0 = s.kings[0], k1 = s.kings[1];
  b[capSq] = 0;
  b[m.to] = m.promo ? m.promo * us : piece;
  b[m.from] = 0;
  let rf = -1, rt = -1;
  if (m.flag === 2) {
    rf = m.to > m.from ? m.from + 3 : m.from - 4;
    rt = m.to > m.from ? m.from + 1 : m.from - 1;
    b[rt] = b[rf]; b[rf] = 0;
  }
  if (Math.abs(piece) === 6) s.kings[us > 0 ? 0 : 1] = m.to;
  s.castle &= (CASTLE_MASK[m.from] ?? 15) & (CASTLE_MASK[m.to] ?? 15);
  s.ep = m.flag === 3 ? m.from + 16 * us : -1;
  s.side = -us;
  const undo = () => {
    s.side = us; s.castle = castle; s.ep = ep; s.kings[0] = k0; s.kings[1] = k1;
    b[m.from] = piece; b[m.to] = 0; b[capSq] = captured;
    if (rf >= 0) { b[rf] = b[rt]; b[rt] = 0; }
  };
  if (attacked(s, s.kings[us > 0 ? 0 : 1], -us)) { undo(); return null; }
  return undo;
}

function evaluate(s: State): number {
  let score = 0, material = 0;
  const b = s.board;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const p = b[sq];
    if (!p) continue;
    const t = Math.abs(p);
    if (t !== 1 && t !== 6) material += VAL[t];
  }
  const endgame = material < 2600;
  for (let sq = 0; sq < 128; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const p = b[sq];
    if (!p) continue;
    const t = Math.abs(p), r = sq >> 4, f = sq & 7;
    const idx = p > 0 ? (7 - r) * 8 + f : r * 8 + f;
    const v = VAL[t] + (t === 6 && endgame ? KING_END[idx] : PST[t][idx]);
    score += p > 0 ? v : -v;
  }
  return score * s.side;
}

export type LevelConfig = { depth: number; time: number; noise: number; random: number; quiesce: boolean };

export const BOT_LEVELS: LevelConfig[] = [
  { depth: 1, time: 500, noise: 250, random: 0.45, quiesce: false },
  { depth: 1, time: 500, noise: 120, random: 0.2, quiesce: false },
  { depth: 2, time: 800, noise: 100, random: 0.08, quiesce: false },
  { depth: 2, time: 1000, noise: 45, random: 0.02, quiesce: true },
  { depth: 3, time: 1500, noise: 30, random: 0, quiesce: true },
  { depth: 4, time: 1800, noise: 10, random: 0, quiesce: true },
  { depth: 5, time: 2800, noise: 0, random: 0, quiesce: true },
  { depth: 7, time: 4500, noise: 0, random: 0, quiesce: true },
];

export function findBestMove(fen: string, cfg: LevelConfig): { from: string; to: string; promotion?: string } | null {
  const s = parse(fen);
  const deadline = Date.now() + cfg.time;
  let nodes = 0, aborted = false, canAbort = false;

  function quiesce(alpha: number, beta: number, ply: number): number {
    const stand = evaluate(s);
    if (!cfg.quiesce || ply > 12) return stand;
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    for (const m of generate(s, true).sort((a, z) => z.score - a.score)) {
      const u = make(s, m);
      if (!u) continue;
      const v = -quiesce(-beta, -alpha, ply + 1);
      u();
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }

  function search(depth: number, alpha: number, beta: number, ply: number): number {
    if (canAbort && (++nodes & 1023) === 0 && Date.now() > deadline) aborted = true;
    if (aborted) return 0;
    const inCheck = attacked(s, s.kings[s.side > 0 ? 0 : 1], -s.side);
    if (inCheck && ply < 8) depth++;
    if (depth <= 0) return quiesce(alpha, beta, ply);
    let legal = 0;
    for (const m of generate(s, false).sort((a, z) => z.score - a.score)) {
      const u = make(s, m);
      if (!u) continue;
      legal++;
      const v = -search(depth - 1, -beta, -alpha, ply + 1);
      u();
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    if (!legal) return inCheck ? -100000 + ply : 0;
    return alpha;
  }

  const roots = generate(s, false).sort((a, z) => z.score - a.score).filter((m) => {
    const u = make(s, m);
    u?.();
    return !!u;
  });
  if (!roots.length) return null;
  const toOut = (m: Move) => ({ from: sqName(m.from), to: sqName(m.to), promotion: m.promo ? "pnbrqk"[m.promo - 1] : undefined });
  if (Math.random() < cfg.random) return toOut(roots[Math.floor(Math.random() * roots.length)]);

  let best = roots[0];
  const noise = roots.map(() => Math.random() * cfg.noise);
  const noiseOf = new Map(roots.map((m, i) => [m, noise[i]]));
  for (let d = 1; d <= cfg.depth; d++) {
    canAbort = d > 1;
    let bestV = -Infinity, bestM = best;
    for (const m of roots) {
      const u = make(s, m)!;
      const n = noiseOf.get(m)!;
      const alpha = cfg.noise ? -200000 : bestV === -Infinity ? -200000 : bestV;
      const v = -search(d - 1, -200000, -alpha, 1) + n;
      u();
      if (aborted) break;
      if (v > bestV) { bestV = v; bestM = m; }
    }
    if (aborted) break;
    best = bestM;
    roots.splice(roots.indexOf(best), 1);
    roots.unshift(best);
    if (Date.now() > deadline || bestV > 90000) break;
  }
  return toOut(best);
}
