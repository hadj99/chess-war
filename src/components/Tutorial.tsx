import { useState } from "react";
import { PIECES, type PieceType } from "../game/info";
import { sfx } from "../audio";
import { Btn, Panel, type Device } from "./ui";
import { cn } from "../utils/cn";

type Lesson = {
  id: string;
  title: string;
  short: string;
  body: string[];
  piece?: PieceType;
  tips?: string[];
  demo?: "board" | "capture" | "check" | "castle" | "promote";
};

const LESSONS: Lesson[] = [
  {
    id: "goal",
    title: "How you win",
    short: "Goal",
    body: [
      "Two armies face each other on an 8×8 board. White always moves first, then players take turns — one move each.",
      "The whole game is about one piece: the enemy King. You win by putting the King in a position where it is attacked and cannot escape. That is checkmate.",
    ],
    tips: ["You never capture the King — you trap it.", "Most games are won by capturing pieces and promoting pawns, not by tricks."],
    demo: "board",
  },
  {
    id: "pawn",
    title: "The Pawn",
    short: "Pawn",
    piece: "p",
    body: [
      "Pawns walk straight forward one square at a time. On their very first move they may go two squares.",
      "They capture differently: one square diagonally forward. A pawn can never capture the piece directly in front of it.",
      "If a pawn reaches the far side of the board, it becomes any piece you want — usually a Queen. That is called promotion.",
    ],
    tips: ["Pawns are your shield and your future Queens.", "A pawn that is blocked in front by an enemy piece cannot move at all."],
    demo: "promote",
  },
  {
    id: "knight",
    title: "The Knight",
    short: "Knight",
    piece: "n",
    body: [
      "The Knight moves in an L: two squares in one direction, then one square sideways.",
      "It is the only piece that can jump over other pieces — yours or the enemy's.",
      "Because of its odd shape it is deadly in the middle of the board, where it attacks up to 8 squares at once.",
    ],
    tips: ["Knights are strongest early: get them out from the corners.", "A knight on the edge controls only half as many squares."],
    demo: "capture",
  },
  {
    id: "bishop",
    title: "The Bishop",
    short: "Bishop",
    piece: "b",
    body: [
      "The Bishop slides diagonally as far as it likes, until something blocks the way.",
      "Each side starts with two bishops: one that lives on light squares and one on dark squares. They never change colour.",
      "Blocked diagonals make a bishop useless — keep its lines open.",
    ],
    tips: ["Bishops love long open diagonals.", "Two bishops working together are stronger than two knights."],
    demo: "capture",
  },
  {
    id: "rook",
    title: "The Rook",
    short: "Rook",
    piece: "r",
    body: [
      "The Rook slides in straight lines: forward, back, left or right, as far as the board allows.",
      "It is worth about 5 pawns and becomes a monster on an open file — a column with no pawns in the way.",
      "The rook is also used for castling, the special King move that hides your King.",
    ],
    tips: ["Put rooks on open columns and on the 7th rank.", "Two rooks on one column defend each other."],
    demo: "castle",
  },
  {
    id: "queen",
    title: "The Queen",
    short: "Queen",
    piece: "q",
    body: [
      "The Queen is a Rook and a Bishop in one piece: she slides in straight lines and diagonals, any distance.",
      "She is the strongest piece on the board — about 9 pawns — so losing her usually costs the game.",
      "Because she is so valuable, don't rush her out early where small pieces can chase her around.",
    ],
    tips: ["Use the Queen to attack, not as a shield.", "Never leave her where a knight can jump at her."],
    demo: "capture",
  },
  {
    id: "king",
    title: "The King",
    short: "King",
    piece: "k",
    body: [
      "The King moves one square in any direction. He may never move to a square where an enemy piece could capture him.",
      "He is not capturable, but if he cannot escape an attack the game is over. That is checkmate.",
      "Three special rules protect him: kings can never stand next to each other, he can castle, and he must always be safe.",
    ],
    tips: ["Keep your King behind a wall of pawns.", "Castle early to tuck him into a corner."],
    demo: "check",
  },
  {
    id: "check",
    title: "Check and checkmate",
    short: "Check",
    body: [
      "When your King is attacked you are in check. You must answer it immediately, using one of three ways:",
      "1. Move the King to a safe square.  2. Capture the attacking piece.  3. Put a piece in the way to block the attack.",
      "If none of those three is possible, it is checkmate and the game ends. If you have no legal move at all but are not in check, it is a draw called stalemate.",
    ],
    tips: ["Check is not the goal — checkmate is.", "Lots of checks that lose a piece are worse than one quiet move."],
    demo: "check",
  },
  {
    id: "castle",
    title: "Castling",
    short: "Castling",
    body: [
      "Once per game you may move your King two squares towards a rook, and that rook jumps to the other side of him. This is castling.",
      "It is the fastest way to safety, but only if: the King and that rook have not moved, no piece stands between them, the King is not in check, and he does not cross or land on an attacked square.",
      "There is also an odd pawn rule called en passant: a pawn may capture an enemy pawn that has just run two squares past it.",
    ],
    tips: ["Castle within the first 10 moves when you can.", "Don't castle into an attack — check the squares first."],
    demo: "castle",
  },
  {
    id: "first",
    title: "Your first game",
    short: "Start",
    body: [
      "You now know enough to play. Three simple ideas win beginner games:",
      "1. Fight for the middle (the four centre squares).  2. Bring out your knights and bishops early.  3. Look at every enemy piece before you move — what does it attack?",
      "When you lose a piece, don't panic. Look for a capture of your own, or a check, or a move that wins it back.",
    ],
    tips: ["Before every move ask: what can my opponent capture?", "Win a level vs Bot to unlock the next, stronger one."],
    demo: "board",
  },
];

function BoardDiagram({ demo }: { demo?: Lesson["demo"] }) {
  const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
  return (
    <div className="mx-auto grid w-full max-w-[240px] grid-cols-8 overflow-hidden rounded-lg border border-amber-200/20">
      {Array.from({ length: 64 }, (_, i) => {
        const r = 7 - Math.floor(i / 8);
        const f = i % 8;
        const dark = (r + f) % 2 === 0;
        const sq = files[f] + (r + 1);
        const marks: Record<string, string> = {
          c3: demo === "promote" ? "♟" : "",
          d5: demo === "capture" ? "♞" : "",
          e4: demo === "board" ? "♙" : "",
          e5: demo === "check" ? "♚" : "",
          g1: demo === "castle" ? "♚" : "",
          f1: demo === "castle" ? "♜" : "",
        };
        const glow = demo === "check" && sq === "e5" ? "bg-red-500/40" : demo === "promote" && sq === "c8" ? "bg-amber-400/50" : "";
        return (
          <div
            key={sq}
            className={cn(
              "relative flex aspect-square items-center justify-center text-[13px] leading-none",
              dark ? "bg-[#5b3a2c]" : "bg-[#d9c8a5]",
              glow,
            )}
          >
            <span className={dark ? "text-amber-100" : "text-stone-900"}>{marks[sq] ?? ""}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Tutorial({ device, onExit, onPlay }: { device: Device; onExit: () => void; onPlay: () => void }) {
  const [i, setI] = useState(0);
  const lesson = LESSONS[i];
  const phone = device === "phone";
  const last = i === LESSONS.length - 1;

  const go = (next: number) => {
    sfx.select();
    setI(Math.max(0, Math.min(LESSONS.length - 1, next)));
  };

  return (
    <div className={cn("flex h-dvh w-full flex-col bg-[#0b0916] text-amber-50", phone ? "" : "items-center")}>
      <div className={cn("flex h-full w-full flex-col gap-2 p-3", phone ? "" : "max-w-3xl")}>
        <header className="flex shrink-0 items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-title truncate text-lg font-black text-amber-200">🎓 Learn Chess</div>
            <div className="text-[11px] text-stone-400">Lesson {i + 1} of {LESSONS.length} · {lesson.short}</div>
          </div>
          <Btn onClick={onExit}>✕ Close</Btn>
        </header>

        <div className="flex shrink-0 gap-1 overflow-x-auto pb-1">
          {LESSONS.map((l, n) => (
            <button
              key={l.id}
              onClick={() => go(n)}
              aria-current={n === i}
              className={cn(
                "shrink-0 rounded-lg border px-2 py-1 text-[11px] font-semibold transition",
                n === i ? "border-amber-300 bg-amber-300/20 text-amber-100" : "border-white/10 bg-white/5 text-stone-300",
              )}
            >
              {n + 1}. {l.short}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <Panel className="p-3">
            <div className="flex items-start gap-3">
              {lesson.piece && <div className="text-5xl leading-none text-amber-200">{PIECES[lesson.piece].icon}</div>}
              <div className="min-w-0">
                <h2 className="font-title text-xl font-bold text-amber-100">{lesson.title}</h2>
                <div className="mt-1 space-y-2 text-sm leading-snug text-stone-300">
                  {lesson.body.map((line) => <p key={line.slice(0, 24)}>{line}</p>)}
                </div>
              </div>
            </div>

            {lesson.piece && (
              <div className="mt-3 rounded-xl bg-white/5 p-2 text-xs text-stone-300">
                <b className="text-amber-200">Moves:</b> {PIECES[lesson.piece].how}
                <br />
                <b className="text-emerald-300">Tip:</b> {PIECES[lesson.piece].tip}
              </div>
            )}

            {lesson.tips && (
              <ul className="mt-3 space-y-1 rounded-xl border border-amber-200/20 bg-amber-300/5 p-2 text-xs text-amber-100/90">
                {lesson.tips.map((tip) => <li key={tip.slice(0, 20)}>• {tip}</li>)}
              </ul>
            )}

            <div className="mt-3">
              <BoardDiagram demo={lesson.demo} />
              <div className="mt-1 text-center text-[10px] uppercase tracking-widest text-stone-500">
                Example position
              </div>
            </div>
          </Panel>
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2">
          <Btn disabled={i === 0} onClick={() => go(i - 1)}>← Back</Btn>
          {last ? (
            <Btn variant="gold" onClick={onPlay}>▶ Play your first game</Btn>
          ) : (
            <Btn variant="gold" onClick={() => go(i + 1)}>Next →</Btn>
          )}
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2">
          <Btn onClick={onExit}>🏠 Menu</Btn>
          <Btn onClick={onPlay}>🤖 Play vs Bot</Btn>
        </div>
      </div>
    </div>
  );
}
