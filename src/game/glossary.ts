/** A detailed chess dictionary: every word you meet in a game or a chess book. */

export type Entry = { term: string; cat: Category; def: string; ex?: string };
export type Category = "Pieces" | "Rules" | "Tactics" | "Strategy" | "Endgame" | "Notation" | "Culture";

export const CATEGORIES: Category[] = ["Pieces", "Rules", "Tactics", "Strategy", "Endgame", "Notation", "Culture"];

export const DICTIONARY: Entry[] = [
  // ---------- Pieces ----------
  { term: "Pawn", cat: "Pieces", def: "The smallest piece. Moves one square forward (two from its start), captures one square diagonally forward, and promotes on the last rank.", ex: "e4, then exd5." },
  { term: "Knight", cat: "Pieces", def: "Moves two squares one way and one square sideways in an L. The only piece that jumps over others; worth about 3 pawns.", ex: "Nf3 attacks e5 and d4." },
  { term: "Bishop", cat: "Pieces", def: "Slides any distance along diagonals and never changes square colour. Worth about 3 pawns.", ex: "Bc4 aims at f7." },
  { term: "Rook", cat: "Pieces", def: "Slides any distance along files and ranks. Worth about 5 pawns; strongest on open files and the 7th rank.", ex: "Re1–e7 wins pawns." },
  { term: "Queen", cat: "Pieces", def: "Rook plus bishop: strongest piece, about 9 pawns. Powerful but easily chased, so develop her after the minor pieces." },
  { term: "King", cat: "Pieces", def: "Moves one square in any direction and may never move into check. Attack him to win; in the endgame he becomes a fighting piece." },
  { term: "Minor piece", cat: "Pieces", def: "A knight or a bishop — the light pieces. A pair of bishops is called ‘the bishop pair’ and is a long-term asset." },
  { term: "Major piece", cat: "Pieces", def: "A queen or a rook — the heavy pieces that decide most endgames." },
  { term: "Promotion", cat: "Pieces", def: "A pawn reaching the last rank becomes a queen, rook, bishop or knight. Under-promotion (usually to a knight) is occasionally the only winning move.", ex: "e8=Q, or e8=N+." },
  { term: "Material", cat: "Pieces", def: "The total of your pieces measured in pawns: pawn 1, knight/bishop 3, rook 5, queen 9.", ex: "Being ‘a piece up’ means a knight or bishop ahead." },

  // ---------- Rules ----------
  { term: "Check", cat: "Rules", def: "The king is attacked. You must answer immediately by moving the king, blocking the line, or capturing the attacker." },
  { term: "Checkmate", cat: "Rules", def: "Check with no legal answer — the game ends. Written ‘#’.", ex: "Qh7# ends the game." },
  { term: "Stalemate", cat: "Rules", def: "The side to move has no legal move and is not in check. Normally a draw; with ‘No draws’ on it is a loss for the trapped side." },
  { term: "Castling", cat: "Rules", def: "King moves two squares toward a rook and the rook jumps over to the other side. Not allowed if either piece has moved, squares between are occupied, or the king is in, through or into check.", ex: "0-0 kingside, 0-0-0 queenside." },
  { term: "En passant", cat: "Rules", def: "French for ‘in passing’: a pawn that advances two squares beside an enemy pawn can be captured as if it had moved one. Only on the very next move.", ex: "White pawn e5, Black plays f7–f5, White plays exf6." },
  { term: "Touch-move", cat: "Rules", def: "Tournament rule: if you deliberately touch a piece you must move it; if you touch an enemy piece you must capture it, unless no legal move exists." },
  { term: "Illegal move", cat: "Rules", def: "A move that breaks a rule — leaving your king in check, moving a pinned piece, moving a piece to a square it cannot reach. It must be taken back." },
  { term: "Fifty-move rule", cat: "Rules", def: "A draw may be claimed if no capture and no pawn move happens in 50 moves by each side." },
  { term: "Threefold repetition", cat: "Rules", def: "A draw may be claimed when the same position occurs three times with the same side to move and the same casting/en-passant rights." },
  { term: "Insufficient material", cat: "Rules", def: "Neither side can possibly mate — for example king and bishop vs king. Immediately drawn (unless draws are switched off)." },
  { term: "Resignation", cat: "Rules", def: "Giving up before checkmate. You simply say ‘I resign’ (or tip your king) when the position is hopeless." },
  { term: "Draw", cat: "Rules", def: "A game with no winner: stalemate, agreement, repetition, the 50-move rule, or insufficient material.", ex: "‘Draw agreed’ ends the game." },
  { term: "Adjournment", cat: "Rules", def: "Suspending a long game to finish later. Rare today outside classical tournaments." },
  { term: "Default time", cat: "Rules", def: "The time given before the clock is started; arriving later than this loses the game." },

  // ---------- Tactics ----------
  { term: "Fork", cat: "Tactics", def: "One piece attacking two targets at once so only one can be saved. Knights are the classic forkers.", ex: "Nd5 forks the queen and the rook." },
  { term: "Pin", cat: "Tactics", def: "A piece is frozen because moving it exposes something more valuable behind. Absolute pin: the king is behind, so the move is illegal.", ex: "Bb5 pins the knight to the king." },
  { term: "Skewer", cat: "Tactics", def: "A pin in reverse: the valuable piece stands in front and must move, losing what is behind it.", ex: "Rh8+ skewers the king and queen." },
  { term: "Discovered attack", cat: "Tactics", def: "Moving one piece unveils an attack from the piece behind it. If both attack, it is a double attack." },
  { term: "Discovered check", cat: "Tactics", def: "A discovered attack that gives check. The moving piece is free to do damage because the opponent must answer the check." },
  { term: "Double check", cat: "Tactics", def: "Two pieces give check at once. Only a king move can answer it — the strongest kind of check.", ex: "Nf6+ with a bishop behind on b2." },
  { term: "Zwischenzug", cat: "Tactics", def: "German for ‘in-between move’: instead of recapturing at once, you insert a stronger move — usually a check — and then recapture better." },
  { term: "Deflection", cat: "Tactics", def: "Forcing a defender away from the square or line it is protecting.", ex: "Qh8+! deflects the rook from f8." },
  { term: "Decoy", cat: "Tactics", def: "Luring an enemy piece onto a square where it becomes a target — often by a sacrifice.", ex: "A rook sacrificed on h7 to pull the king out." },
  { term: "Overloading", cat: "Tactics", def: "Giving one defender two jobs it cannot both do, then attacking the one it abandons." },
  { term: "Removing the defender", cat: "Tactics", def: "Capture or chase away the piece that guards your target, then take the target." },
  { term: "X-ray", cat: "Tactics", def: "A piece attacks through a friendly piece standing on the same line — the threat appears the moment it moves." },
  { term: "Windmill", cat: "Tactics", def: "A repeating discovered check with a rook and bishop that scoops up material move after move." },
  { term: "Smothered mate", cat: "Tactics", def: "A knight mates a king that is surrounded by its own pieces and cannot move.", ex: "The classic Nf7# after a queen sacrifice." },
  { term: "Boden's mate", cat: "Tactics", def: "Two bishops on crossing diagonals mate a castled king whose escape squares the bishops cover." },
  { term: "Back-rank mate", cat: "Tactics", def: "A rook or queen mates along the last rank because the king is trapped by its own pawns. The most common mate in club chess." },
  { term: "Sacrifice", cat: "Tactics", def: "Giving material voluntarily for a concrete gain: mate, a stronger attack, or a winning endgame." },
  { term: "Gambit", cat: "Tactics", def: "An opening that offers material — usually a pawn — for faster development. Queen's Gambit, King's Gambit.", ex: "1.d4 d5 2.c4 offers the c-pawn." },
  { term: "Combination", cat: "Tactics", def: "A forced sequence of moves using tactics to reach a definite goal — a mate or a material win." },
  { term: "Trap", cat: "Tactics", def: "A move that looks natural but allows a hidden tactic. A ‘chess trap’ is a line designed to catch the careless." },
  { term: "Poisoned pawn", cat: "Tactics", def: "A pawn that looks free but whose capture leads into a strong attack or a lost position." },
  { term: "Blunder", cat: "Tactics", def: "A serious mistake that loses material or the game, usually a piece left hanging." },
  { term: "Hanging piece", cat: "Tactics", def: "A piece that is attacked and not defended — free material for the opponent." },
  { term: "Zugzwang", cat: "Tactics", def: "German for ‘compulsion to move’: every legal move makes the position worse. Common in king-and-pawn endgames." },

  // ---------- Strategy ----------
  { term: "Tempo", cat: "Strategy", def: "One move of time. Developing with a threat gains a tempo; pointless moves lose one." },
  { term: "Initiative", cat: "Strategy", def: "The ability to dictate play — the opponent is answering your threats instead of making their own plan." },
  { term: "Development", cat: "Strategy", def: "Bringing knights and bishops out of their starting squares toward the centre. The main job of the opening." },
  { term: "Centre control", cat: "Strategy", def: "Occupying or attacking d4, e4, d5, e5 with pawns and pieces. Pieces control more squares from the centre." },
  { term: "Space", cat: "Strategy", def: "The territory your pawns and pieces control. More space lets you switch pieces between wings faster." },
  { term: "Open file", cat: "Strategy", def: "A file with no pawns on it — the natural home for your rooks.", ex: "Rooks doubled on the c-file." },
  { term: "Half-open file", cat: "Strategy", def: "A file with no friendly pawns but at least one enemy pawn — a good attacking lane." },
  { term: "Outpost", cat: "Strategy", def: "A square in enemy territory that your piece occupies safely, usually defended by a pawn and impossible to chase with pawns.", ex: "A knight on d6 behind a c5 pawn." },
  { term: "Hole", cat: "Strategy", def: "A square that no pawn can ever defend again. Enemy pieces love to sit on your holes." },
  { term: "Pawn structure", cat: "Strategy", def: "The fixed skeleton of pawns. It decides where the open lines are and which pieces are good or bad." },
  { term: "Doubled pawns", cat: "Strategy", def: "Two pawns on the same file. They cannot defend each other and block the file." },
  { term: "Isolated pawn", cat: "Strategy", def: "A pawn with no friendly pawns on the neighbouring files; it can never be defended by a pawn and becomes a target." },
  { term: "Passed pawn", cat: "Strategy", def: "A pawn with no enemy pawn in front of it on its file or the neighbouring files. A future queen — support and push it." },
  { term: "Backward pawn", cat: "Strategy", def: "A pawn behind its neighbours that cannot advance safely; a permanent target on a half-open file." },
  { term: "Pawn break", cat: "Strategy", def: "A pawn advance that challenges the enemy structure and opens lines for your pieces.", ex: "f4 to open the f-file." },
  { term: "Minority attack", cat: "Strategy", def: "Pushing two pawns against three to create a weakness on a half-open file." },
  { term: "Blockade", cat: "Strategy", def: "Stopping a passed pawn by placing a piece — ideally a knight — directly in front of it." },
  { term: "Prophylaxis", cat: "Strategy", def: "Quietly preventing the opponent's plan before it starts. Nimzowitsch's idea: ‘first stop the threat, then make your own’." },
  { term: "Fianchetto", cat: "Strategy", def: "Developing a bishop on the long diagonal by pushing the b- or g-pawn one square.", ex: "g3 and Bg2." },
  { term: "Battery", cat: "Strategy", def: "Two pieces lined up on the same line aiming at the same target, like queen and bishop on b1–h7." },
  { term: "Bishop pair", cat: "Strategy", def: "Having both bishops while the opponent has none; they cover both colours and shine in open positions." },
  { term: "Bad bishop", cat: "Strategy", def: "A bishop blocked by your own pawns on its colour. Fix it by moving pawns off that colour." },
  { term: "Space advantage", cat: "Strategy", def: "More room to manoeuvre; the cramped side must be careful not to get squeezed." },
  { term: "Compensation", cat: "Strategy", def: "What you get for sacrificed material — activity, the initiative, a strong structure or attacking chances." },
  { term: "Initiative sacrifice", cat: "Strategy", def: "Giving material for lasting activity rather than a forced win." },
  { term: "Weak square", cat: "Strategy", def: "A square that cannot be defended by a pawn and is easy for the opponent to occupy." },
  { term: "King safety", cat: "Strategy", def: "How well shielded your king is. Castling, an intact pawn cover and no open lines near him." },

  // ---------- Endgame ----------
  { term: "Endgame", cat: "Endgame", def: "The final phase: few pieces, kings active, passed pawns and promotion decide the result." },
  { term: "Lucena position", cat: "Endgame", def: "The standard winning rook endgame: king and rook vs king and rook, with the ‘bridge’ technique to escape checks." },
  { term: "Philidor position", cat: "Endgame", def: "The standard drawing rook endgame: rook on the third rank stops the enemy king advancing, giving a draw." },
  { term: "Opposition", cat: "Endgame", def: "Kings facing each other with one square between. Take the opposition by making the opponent move — then their king must step aside." },
  { term: "Key squares", cat: "Endgame", def: "The squares in front of a pawn that guarantee promotion once your king reaches them." },
  { term: "Square of the pawn", cat: "Endgame", def: "The imaginary box that shows whether a king can catch a running pawn." },
  { term: "Fortress", cat: "Endgame", def: "A position where the weaker side holds a draw by pure defence even though material is against them." },
  { term: "Triangulation", cat: "Endgame", def: "Losing a move with the king on a three-square path to put the opponent in zugzwang." },
  { term: "Rook behind the pawn", cat: "Endgame", def: "Tarrasch's rule: put your rook behind a passed pawn — yours or theirs.", ex: "Ra8 behind the a-pawn." },
  { term: "Ladder mate", cat: "Endgame", def: "Two rooks (or a rook and queen) pushing the king to the edge one rank at a time." },
  { term: "Staircase mate", cat: "Endgame", def: "A mating pattern where pieces step up the board together, each covering the previous one." },
  { term: "The 7th rank", cat: "Endgame", def: "A rook on the enemy's second rank (the 7th from yours) attacks pawns and cuts off the king." },

  // ---------- Notation ----------
  { term: "Algebraic notation", cat: "Notation", def: "The standard way to write moves: piece letter + destination square, with x for captures and + for check.", ex: "1.e4 e5 2.Nf3 Nc6" },
  { term: "FEN", cat: "Notation", def: "Forsyth–Edwards Notation: one line of text describing a whole position (piece placement, side to move, castling, en passant, counters)." },
  { term: "PGN", cat: "Notation", def: "Portable Game Notation: a text file of a complete game with its moves and headers." },
  { term: "0-0 / 0-0-0", cat: "Notation", def: "Kingside and queenside castling." },
  { term: "x", cat: "Notation", def: "A capture, as in Nxe5 (knight takes on e5)." },
  { term: "+ and #", cat: "Notation", def: "Plus means check, hash means checkmate." },
  { term: "! and ?", cat: "Notation", def: "Good move and bad move. !! brilliant, ?? blunder, !? interesting, ?! dubious." },
  { term: "=", cat: "Notation", def: "An equal position, or a promotion (e8=Q)." },
  { term: "ECO", cat: "Notation", def: "Encyclopaedia of Chess Openings: the A00–E99 code system that names openings." },
  { term: "File and rank", cat: "Notation", def: "Files are the vertical columns a–h; ranks are the horizontal rows 1–8." },
  { term: "Diagonals", cat: "Notation", def: "Lines of squares of the same colour running corner to corner; named by their two end squares, like a1–h8." },
  { term: "Light/dark squares", cat: "Notation", def: "The two square colours. a1 is dark, h1 is light; each bishop lives on one colour for the whole game." },

  // ---------- Culture ----------
  { term: "Grandmaster (GM)", cat: "Culture", def: "The highest title in chess, awarded by FIDE after achieving norms and a 2500 rating. IM (International Master) sits just below." },
  { term: "Elo rating", cat: "Culture", def: "A number measuring playing strength. A 200-point gap means the stronger player is expected to score about 75%." },
  { term: "FIDE", cat: "Culture", def: "The International Chess Federation, founded in 1924, which runs the World Championship and awards titles." },
  { term: "World Champion", cat: "Culture", def: "The title held by the winner of the World Championship match. Early champions include Steinitz, Lasker, Capablanca and Alekhine." },
  { term: "Romantic era", cat: "Culture", def: "19th-century chess of swashbuckling sacrificial attacks, before positional theory became dominant." },
  { term: "Hypermodern", cat: "Culture", def: "The 1920s school (Nimzowitsch, Réti, Grünfeld) that controlled the centre from a distance with pieces instead of occupying it with pawns." },
  { term: "Simultaneous", cat: "Culture", def: "One strong player facing many opponents at once, walking between boards — a ‘simul’." },
  { term: "Blitz and bullet", cat: "Culture", def: "Very fast chess: blitz is usually 3–5 minutes per side, bullet 1–2 minutes." },
  { term: "Fool's mate", cat: "Culture", def: "The fastest possible checkmate, in two moves: 1.f3 e5 2.g4 Qh4#." },
  { term: "Scholar's mate", cat: "Culture", def: "The four-move mate beginners fall for: 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6?? 4.Qxf7#." },
  { term: "Opera game", cat: "Culture", def: "Morphy's 1858 masterpiece played at the Paris Opera, a model of development and open lines." },
  { term: "Immortal game", cat: "Culture", def: "Anderssen vs Kieseritzky, 1851: a queen and both rooks sacrificed for mate." },
  { term: "Evergreen game", cat: "Culture", def: "Anderssen vs Dufresne, 1852: another romantic classic finishing with a spectacular combination." },
  { term: "Berserk", cat: "Culture", def: "Online chess term: giving up half your clock for an extra bonus point, usually in the first move." },
  { term: "Flag", cat: "Culture", def: "To lose on time — your clock ‘flags’ when it runs out." },
];

export function searchDictionary(query: string, cat: Category | "All"): Entry[] {
  const q = query.trim().toLowerCase();
  return DICTIONARY
    .filter((e) => (cat === "All" || e.cat === cat))
    .filter((e) => !q || `${e.term} ${e.def} ${e.ex ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => a.term.localeCompare(b.term));
}
