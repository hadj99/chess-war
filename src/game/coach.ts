/**
 * The Coach: a small offline chess teacher. It reads your question, finds the
 * best matching topic and answers in plain language — no server, no network.
 */

export type Topic = { id: string; title: string; tags: string[]; body: string };

export const TOPICS: Topic[] = [
  {
    id: "objective",
    title: "How do you win a game of chess?",
    tags: ["win", "goal", "objective", "start", "basic", "beginner", "how to play"],
    body:
      "You win by checkmating the enemy king: attacking it so that it is in check and has no legal way out.\n\n" +
      "Three things decide every game:\n" +
      "1. Material — pieces you own. Pawn 1, knight 3, bishop 3, rook 5, queen 9.\n" +
      "2. Activity — pieces that have squares to go to.\n" +
      "3. King safety — a king behind pawns lives longer than one in the open.\n\n" +
      "A game is also drawn by stalemate (the side to move has no legal move and is not in check) or by repetition/50-move rules — unless you switch ‘No draws’ on.",
  },
  {
    id: "opening-principles",
    title: "What should I do in the first moves?",
    tags: ["opening", "first move", "start", "beginner", "principles", "development"],
    body:
      "Four rules cover 90% of openings:\n" +
      "1. Put a pawn in the centre (e4, d4, or both). Centre pawns give your pieces room.\n" +
      "2. Develop knights and bishops before repeating moves. Each piece once, towards the centre.\n" +
      "3. Castle early — usually by move 8. It hides the king and activates a rook.\n" +
      "4. Do not move the same piece twice or bring the queen out early; she becomes a target.\n\n" +
      "A safe plan: e4, Nf3, Bc4, 0-0, d3, then a rook to e1.",
  },
  {
    id: "pawn",
    title: "How does the pawn move?",
    tags: ["pawn", "moves", "piece", "en passant", "promotion"],
    body:
      "A pawn moves one square forward, or two from its starting square. It captures one square diagonally forward — never straight ahead.\n\n" +
      "Special rules:\n" +
      "• En passant: if an enemy pawn runs two squares past your pawn's capture square, you may capture it as if it moved one square. Only on the very next move.\n" +
      "• Promotion: reaching the last rank turns the pawn into a queen, rook, bishop or knight (almost always a queen).",
  },
  {
    id: "knight",
    title: "How does the knight move?",
    tags: ["knight", "horse", "moves", "piece", "fork"],
    body:
      "The knight moves in an L: two squares one way, then one square sideways. It is the only piece that jumps over others.\n\n" +
      "Because of the L, a knight on the rim is weak (‘a knight on the rim is dim’) and a knight in the centre touches eight squares.\n\n" +
      "Its favourite trick is the fork: attacking two valuable pieces at once. A knight on e5 or d5 is usually a monster.",
  },
  {
    id: "bishop",
    title: "How does the bishop move?",
    tags: ["bishop", "moves", "piece", "diagonal"],
    body:
      "The bishop slides any distance diagonally. It never changes square colour, so you always have one light-squared and one dark-squared bishop.\n\n" +
      "Bishops love open diagonals and hate blocked pawn chains. A ‘bad bishop’ is one stuck behind its own pawns. In the endgame, two bishops working together are very strong.",
  },
  {
    id: "rook",
    title: "How does the rook move?",
    tags: ["rook", "castle", "moves", "piece", "file"],
    body:
      "The rook slides any distance in straight lines: up, down, left, right. It is worth about 5 pawns — the second strongest piece.\n\n" +
      "Rooks want open files (columns with no pawns) and the 7th rank, where they eat pawns. Two rooks doubled on a file are twice as annoying.",
  },
  {
    id: "queen",
    title: "How does the queen move?",
    tags: ["queen", "moves", "piece", "strongest"],
    body:
      "The queen combines rook and bishop: any distance in straight lines or diagonals. She is the strongest piece, about 9 pawns.\n\n" +
      "Because she is so valuable, do not develop her too early — a queen chased by knights and bishops wastes your moves. Bring her out once the minor pieces are placed, and use her to attack with support.",
  },
  {
    id: "king",
    title: "How does the king move?",
    tags: ["king", "moves", "piece", "castle", "check", "checkmate"],
    body:
      "The king moves one square in any direction, and may castle. He may never move into check, and kings can never stand next to each other.\n\n" +
      "Castling: king two squares toward a rook, rook jumps to the other side. Requirements: neither piece has moved, no pieces between them, the king is not in check and does not pass through an attacked square.\n\n" +
      "In the endgame the king becomes a fighting piece — walk him toward the action.",
  },
  {
    id: "check",
    title: "What is check and what do I do about it?",
    tags: ["check", "defend", "escape", "in danger", "help"],
    body:
      "Check means your king is attacked. You must answer it immediately, in one of three ways:\n" +
      "1. Move the king to a safe square.\n" +
      "2. Block the line with another piece.\n" +
      "3. Capture the attacking piece.\n\n" +
      "You may never ignore check or make a move that leaves your king attacked. If none of the three answers exists, it is checkmate and the game is over.",
  },
  {
    id: "checkmate",
    title: "How do I checkmate someone?",
    tags: ["checkmate", "mate", "win", "attack", "finish"],
    body:
      "Checkmate needs two things at once: the king is attacked, and every escape square, blocking square and capture is covered.\n\n" +
      "The classic patterns:\n" +
      "• Back-rank mate — a rook or queen on the last rank while the king is walled in by its own pawns.\n" +
      "• Smothered mate — a knight mates a king surrounded by its own pieces.\n" +
      "• Queen + king — walk the enemy king to the edge, keep one knight's-move away, then deliver mate.\n" +
      "• Two rooks — ‘ladder mate’: push the king to the edge one rank at a time.",
  },
  {
    id: "fork",
    title: "What is a fork?",
    tags: ["fork", "tactic", "double attack", "knight"],
    body:
      "A fork is one piece attacking two targets at once, so the opponent can only save one.\n\n" +
      "Knights fork best because their attacks are hard to see. Pawns fork too (a pawn attacking two pieces is often worth a rook). Queens fork from a distance.\n\n" +
      "Look for forks after every check and every capture — those are the moments when pieces land on new squares.",
  },
  {
    id: "pin",
    title: "What is a pin?",
    tags: ["pin", "tactic", "skewer"],
    body:
      "A pin freezes a piece because moving it would expose something more valuable behind it.\n\n" +
      "Absolute pin: the piece behind is the king — the pinned piece may not legally move.\n" +
      "Relative pin: the piece behind is a queen or rook — moving is legal but costs material.\n\n" +
      "Bishops and rooks do the pinning. A skewer is the same idea in reverse: the valuable piece is in front and must move, losing what stands behind it.",
  },
  {
    id: "discovered",
    title: "What is a discovered attack?",
    tags: ["discovered", "tactic", "attack", "double check"],
    body:
      "A discovered attack happens when you move one piece out of the way and the piece behind it suddenly attacks something.\n\n" +
      "If the moving piece also attacks something, that is a double attack and usually wins material. If the piece behind gives check, it is a discovered check — and if the moving piece gives check too, a double check, which can only be answered by moving the king.",
  },
  {
    id: "hanging",
    title: "Why do I keep losing pieces?",
    tags: ["blunder", "hanging", "mistake", "lose", "help", "improve"],
    body:
      "Almost every lost piece is one of these three:\n" +
      "1. A piece is undefended and attacked (hanging). Before moving, ask: ‘what did that move leave behind?’\n" +
      "2. A piece is defended but the attacker is worth less — trading a rook for a pawn always loses.\n" +
      "3. A piece is overloaded — one defender guarding two things.\n\n" +
      "The habit that fixes most of it: after every move, list the opponent's checks, captures and threats, then answer them.",
  },
  {
    id: "values",
    title: "What are the pieces worth?",
    tags: ["value", "points", "trade", "material"],
    body:
      "Standard values: pawn 1, knight 3, bishop 3, rook 5, queen 9. The king has no value — losing him ends the game.\n\n" +
      "Use the values to judge trades: knight for rook is good, bishop for knight is usually equal, two minor pieces (6) beat a rook and a pawn (6) in most positions because they coordinate.\n\n" +
      "Values are a guide, not a law: a knight on a great square can be worth more than a rook on a terrible one.",
  },
  {
    id: "castling",
    title: "When should I castle?",
    tags: ["castle", "castling", "king safety", "opening"],
    body:
      "Castle as soon as your knights and bishops are out and the squares between king and rook are clear — usually moves 5 to 10.\n\n" +
      "Castle toward the side where your pawns are untouched. Do not castle into an attack, and be careful if the opponent already has pieces aimed at that corner.\n\n" +
      "Late-game tip: if the centre opens up, an uncastled king is often the losing factor.",
  },
  {
    id: "doubled",
    title: "What are doubled and isolated pawns?",
    tags: ["pawn", "doubled", "isolated", "structure", "weak"],
    body:
      "Doubled pawns: two pawns on the same file. They cannot defend each other and block each other's advance.\n" +
      "Isolated pawn: no friendly pawn on the files beside it — nothing can defend it.\n" +
      "Passed pawn: no enemy pawn can stop it from promoting. Passed pawns are gold in the endgame; push them.\n\n" +
      "Healthy pawn structures are chains that support each other, ideally with pawns in the centre.",
  },
  {
    id: "endgame",
    title: "How do I finish a winning endgame?",
    tags: ["endgame", "finish", "win", "queen", "rook", "king"],
    body:
      "Winning an endgame is a routine — learn three of them:\n\n" +
      "King + queen vs king: keep your king a knight's move from theirs, use the queen to shrink the box, and mate on the edge.\n" +
      "King + rook vs king: same box, rook cuts ranks, king walks up.\n" +
      "King + pawn vs king: get the king in front of the pawn and use the ‘key squares’ — with the king two ranks ahead of the pawn, the pawn promotes.\n\n" +
      "Rules of thumb: activate the king first, then pawns; rooks belong behind passed pawns; do not rush — avoid stalemate with a bare king.",
  },
  {
    id: "stalemate",
    title: "How do I avoid stalemate?",
    tags: ["stalemate", "draw", "no draws", "endgame"],
    body:
      "Stalemate is a draw that happens when the side to move has no legal move but is not in check. It usually appears when you are winning with a queen or rook and take away every square at once.\n\n" +
      "Before every king-hunting move, ask: ‘does the enemy king still have a legal move?’ If not, it is a draw, not a win.\n\n" +
      "In this game the ‘No draws’ option is on by default: stalemate no longer ends the game, and a trapped bare king simply loses.",
  },
  {
    id: "notation",
    title: "How do I read chess notation?",
    tags: ["notation", "algebraic", "read", "symbols", "text"],
    body:
      "Squares: files a–h (left to right from White) and ranks 1–8 (from White's side). e4 is the fourth square up the e-file.\n\n" +
      "Pieces: K king, Q queen, R rook, B bishop, N knight. Pawns have no letter.\n" +
      "Move: Nf3 = knight to f3. exd5 = e-pawn captures on d5. 0-0 = kingside castle, 0-0-0 = queenside. e8=Q = promotion. + check, # checkmate.\n\n" +
      "A game is written as numbered pairs: 1. e4 e5 2. Nf3 Nc6 …",
  },
  {
    id: "tempo",
    title: "What is tempo?",
    tags: ["tempo", "time", "initiative", "moves"],
    body:
      "A tempo is one move of time. Gaining a tempo means forcing the opponent to waste a move — attacking a queen that must run away, for example.\n\n" +
      "Checks, threats and attacks all gain tempo. Wandering pieces and repeated moves lose it. In the opening, developing with a threat is one of the strongest habits you can build.",
  },
  {
    id: "plan",
    title: "How do I make a plan?",
    tags: ["plan", "strategy", "middlegame", "improve", "think"],
    body:
      "Ask four questions on every move:\n" +
      "1. What is my opponent threatening?\n" +
      "2. Do I have checks, captures or threats?\n" +
      "3. Which of my pieces is doing nothing? Improve the worst one.\n" +
      "4. Where do I want my pieces in five moves?\n\n" +
      "Good plans come from the position, not from memory: attack where you have more pieces, trade when you are ahead in material, and open a second front when the first is blocked.",
  },
  {
    id: "exchange",
    title: "Should I trade pieces?",
    tags: ["trade", "exchange", "simplify", "material"],
    body:
      "Trade when it helps you:\n" +
      "• You are ahead in material — fewer pieces make your advantage easier to convert.\n" +
      "• You are cramped — trades give you breathing room.\n" +
      "• You can remove your opponent's best piece.\n\n" +
      "Keep pieces when: you are attacking, you have more space, or the opponent's king is unsafe. Never trade just to be safe — that is how winning positions turn into draws.",
  },
  {
    id: "attack-king",
    title: "How do I attack the king?",
    tags: ["attack", "king", "sacrifice", "attack the king"],
    body:
      "An attack on the king needs three ingredients: more attackers than defenders near the king, an open line (file or diagonal), and a target to break (usually the pawn in front of the king).\n\n" +
      "The recipe:\n" +
      "1. Aim pieces at the castled king; a bishop on the long diagonal, a knight to f5 or h5.\n" +
      "2. Open a file with a pawn break (g4, h4) when your pieces are ready.\n" +
      "3. Sacrifice on h7/g7 only when the follow-up is check after check.\n\n" +
      "If the attack stalls, switch to the other wing — a king that never gets a quiet move is already half beaten.",
  },
  {
    id: "defence",
    title: "How do I defend better?",
    tags: ["defend", "defence", "defense", "survive", "attack incoming"],
    body:
      "Defence is not only blocking:\n" +
      "1. Count attackers and defenders of the square being attacked. Equal counts usually hold; fewer loses.\n" +
      "2. Answer the threat, then improve a piece.\n" +
      "3. Trade off the opponent's strongest attacker.\n" +
      "4. Give back material to reach a defensible endgame — losing a pawn beats losing the game.\n\n" +
      "When in check: move, block, or capture — in that order of convenience.",
  },
  {
    id: "improve-bot",
    title: "How do I beat the bot?",
    tags: ["bot", "computer", "ai", "beat", "level"],
    body:
      "Bots punish loose pieces and love free material. Beat them with:\n" +
      "1. Sound development — castle early, connect your rooks.\n" +
      "2. Simple tactics — before every move, check their checks, captures and threats.\n" +
      "3. Long-term targets — attack the weakest pawn, then trade into a winning endgame.\n" +
      "4. Patience — do not play a ‘brilliant’ sacrifice you cannot calculate to the end.\n\n" +
      "High levels see short tactics very well, so avoid positions full of tricks and play solid, active chess.",
  },
  {
    id: "time",
    title: "How should I use my thinking time?",
    tags: ["time", "think", "slow", "clock", "focus"],
    body:
      "Spend most of your time on three moments: just after the opening ends, when a piece is captured, and when the opponent's king becomes unsafe.\n\n" +
      "On quiet moves, trust your plan and move quickly. Before moving, do the one-second safety check: ‘Is my king safe? Is my piece defended? Did I leave anything behind?’\n\n" +
      "Blitz rules of thumb: three seconds for obvious recaptures, longer for the first move of a new phase.",
  },
  {
    id: "first-game",
    title: "I have never played — where do I start?",
    tags: ["beginner", "never", "first", "start", "learn"],
    body:
      "Start with the pieces, one at a time:\n" +
      "1. Pawn: one forward, captures diagonally.\n" +
      "2. Knight: the L jump, the only piece that jumps.\n" +
      "3. Bishop: diagonals only. Rook: straight lines only.\n" +
      "4. Queen: both. King: one square, never into check.\n\n" +
      "Then learn two goals: castle early, and take free material. Play the lowest bot level, say ‘I want a hint’ if you get stuck, and check the Dictionary for any word you do not know.",
  },
  {
    id: "hint",
    title: "Can you give me a hint for my game?",
    tags: ["hint", "help", "now", "stuck", "suggest"],
    body:
      "I cannot see your board, but these four questions find a good move in almost any position:\n" +
      "1. Is anything of mine attacked and undefended?\n" +
      "2. Does the opponent have checks, captures or threats I must answer?\n" +
      "3. Can I capture something for free, or attack two things at once?\n" +
      "4. Which piece is doing the least? Move it to a square with more reach.\n\n" +
      "In this game you can also switch on the coaching helpers: ‘Quick guide’ shows the legal moves and threatened squares while you tap.",
  },
  {
    id: "tactics-list",
    title: "Which tactics should I learn first?",
    tags: ["tactics", "list", "learn", "pattern"],
    body:
      "In this order:\n" +
      "1. Fork — one piece, two targets.\n" +
      "2. Pin — a piece that cannot move.\n" +
      "3. Skewer — the big piece in front must move.\n" +
      "4. Discovered attack — moving one piece reveals another's attack.\n" +
      "5. Removing the defender — capture or chase away what guards a target.\n" +
      "6. Deflection and overload — make one defender do two jobs, then take one.\n" +
      "7. Back-rank mate — the most common mate in club chess.\n\n" +
      "Practise each one until you spot it in two seconds; that is when tactics start winning games.",
  },
];

export type Answer = { title: string; body: string; suggestions: string[] };

const STOP = new Set(["the", "a", "an", "is", "are", "do", "does", "how", "what", "why", "can", "i", "my", "me", "to", "of", "in", "on", "for", "and", "it", "this", "that", "you", "should", "when", "where", "with", "be", "am", "was", "were", "get", "gets"]);

const words = (q: string) => q.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));

const score = (topic: Topic, query: string[]) => {
  const haystack = `${topic.title} ${topic.tags.join(" ")} ${topic.body}`.toLowerCase();
  let s = 0;
  for (const w of query) {
    if (topic.tags.includes(w)) s += 6;
    else if (topic.title.toLowerCase().includes(w)) s += 3;
    else if (haystack.includes(w)) s += 1;
  }
  return s;
};

const SUGGESTIONS = [
  "How does the knight move?",
  "What should I do in the first moves?",
  "Why do I keep losing pieces?",
  "How do I checkmate?",
  "What is a fork?",
  "How do I finish a winning endgame?",
];

export function askCoach(question: string): Answer {
  const query = words(question);
  if (!query.length) {
    return {
      title: "Ask me anything about chess",
      body:
        "I am your coach. I can explain any piece, rule, tactic, opening idea or endgame routine in plain words.\n\n" +
        "Try ‘how does the bishop move’, ‘what is a pin’, ‘why do I lose pieces’ or ‘teach me step by step’.",
      suggestions: SUGGESTIONS,
    };
  }
  const ranked = TOPICS.map((t) => ({ t, s: score(t, query) })).sort((a, b) => b.s - a.s);
  const best = ranked[0];
  if (!best || best.s < 3) {
    return {
      title: "I am not sure about that one",
      body:
        "I did not find a lesson that matches. I know these areas: the six pieces, special rules (castling, promotion, en passant), checks and mates, tactics (fork, pin, skewer, discovered attack), pawn structure, openings, planning, defence, endgames and notation.\n\n" +
        "Ask in shorter words, for example ‘what is a pin’ or ‘how do rooks move’.",
      suggestions: SUGGESTIONS,
    };
  }
  const others = ranked.slice(1, 4).filter((r) => r.s > 2).map((r) => r.t.title);
  return { title: best.t.title, body: best.t.body, suggestions: others.length ? others : SUGGESTIONS.slice(0, 4) };
}

export type Lesson = { title: string; goal: string; steps: string[] };

export const LESSONS: Lesson[] = [
  {
    title: "1 · The board and the pieces",
    goal: "Learn what each piece is called and where it starts.",
    steps: [
      "The board is 64 squares: files a–h across, ranks 1–8 up. Each square has one name, like e4.",
      "Every side has 8 pawns, 2 knights, 2 bishops, 2 rooks, 1 queen and 1 king.",
      "The queen always starts on her own colour: white queen on d1 (light), black queen on d8 (dark).",
      "Kings start on e1 and e8; the rooks sit in the corners.",
    ],
  },
  {
    title: "2 · How the pawn moves",
    goal: "March pawns forward and capture diagonally.",
    steps: [
      "A pawn moves one square forward — two on its very first move.",
      "It captures one square diagonally forward. It can never capture straight ahead.",
      "Reaching the last rank promotes it: choose a queen (usually) or a knight.",
      "En passant: a pawn that runs two squares past your pawn can be captured as if it stepped one — only immediately.",
    ],
  },
  {
    title: "3 · Knights and bishops",
    goal: "Use the jumping knight and the sliding bishop.",
    steps: [
      "Knight: two squares one way, one square sideways — an L. It jumps over everything.",
      "Bishop: slides along diagonals, any distance, but stays on its own colour forever.",
      "A knight in the centre controls 8 squares; on the edge, only 2–4.",
      "Develop both knights and both bishops in the first ten moves.",
    ],
  },
  {
    title: "4 · Rooks, queen and king",
    goal: "Know the heavy pieces and how the king behaves.",
    steps: [
      "Rook: straight lines, any distance. Strong on open files.",
      "Queen: rook + bishop. Strongest piece — keep her safe early.",
      "King: one square in any direction, and he may never move into check.",
      "Kings may not stand next to each other.",
    ],
  },
  {
    title: "5 · Castling",
    goal: "Castle in the first ten moves of every game.",
    steps: [
      "Clear the squares between king and rook (knight and bishop out).",
      "King moves two squares toward the rook; the rook jumps to the other side.",
      "You cannot castle out of, through, or into check, or after either piece has moved.",
      "Castling hides the king and brings a rook into the game — two jobs in one move.",
    ],
  },
  {
    title: "6 · Check, checkmate, stalemate",
    goal: "Spot checks and finish games.",
    steps: [
      "Check = the king is attacked. Answer it: move, block, or capture the attacker.",
      "Checkmate = check with no legal answer. The game ends.",
      "Stalemate = no legal move and no check. Normally a draw — here ‘No draws’ is on by default, so the trapped side simply loses.",
      "Look for back-rank mates: a rook or queen on the last rank while the king is walled in by pawns.",
    ],
  },
  {
    title: "7 · Piece values and trades",
    goal: "Stop giving away material.",
    steps: [
      "Values: pawn 1, knight 3, bishop 3, rook 5, queen 9.",
      "Never trade a rook for a knight; never lose a piece for nothing.",
      "After every opponent move, ask: what is now attacked and is it defended?",
      "Two minor pieces usually beat a rook and a pawn, because they help each other.",
    ],
  },
  {
    title: "8 · The four opening rules",
    goal: "Reach a healthy position by move 10.",
    steps: [
      "Take the centre with a pawn (e4 or d4, or both).",
      "Develop a knight and a bishop toward the centre — each piece once.",
      "Castle early.",
      "Connect your rooks, then make a plan: attack a weakness or open a file.",
    ],
  },
  {
    title: "9 · Tactics: fork and pin",
    goal: "Win material with two-move tricks.",
    steps: [
      "Fork: one piece attacks two targets. Knights do it best.",
      "Pin: a piece cannot move because something valuable stands behind it.",
      "Look for tactics after every check, capture and threat — pieces on new squares create them.",
      "Before you move, ask whether the square you leave behind is now weak.",
    ],
  },
  {
    title: "10 · Basic endgames",
    goal: "Convert a winning position.",
    steps: [
      "King + queen vs king: use the queen to shrink the box, bring your king close, mate on the edge.",
      "King + rook vs king: cut ranks with the rook, walk the king up.",
      "King + pawn: put your king in front of the pawn and push.",
      "Rooks belong behind passed pawns — yours and theirs.",
    ],
  },
];
