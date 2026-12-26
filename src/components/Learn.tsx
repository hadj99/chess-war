import { useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Bot, Info, Send, Sparkles, Search, ChevronDown, GraduationCap } from "lucide-react";
import { askCoach, LESSONS } from "../game/coach";
import { CATEGORIES, DICTIONARY, searchDictionary, type Category } from "../game/glossary";
import { Btn, Panel } from "./ui";
import { sfx } from "../audio";
import { cn } from "../utils/cn";

type Tab = "coach" | "dictionary" | "about";
type Msg = { from: "you" | "coach"; text: string; title?: string; suggestions?: string[] };

const GREETING: Msg = {
  from: "coach",
  title: "Your coach is ready",
  text:
    "Ask me anything about chess — the pieces, the rules, tactics, openings, endgames or how to beat the bot.\n\n" +
    "For example: “how does the knight move?”, “what is a pin?”, “why do I keep losing pieces?”",
  suggestions: ["How does the knight move?", "What should I do in the first moves?", "Why do I keep losing pieces?", "How do I checkmate?"],
};

export function Learn({ onExit, version }: { onExit: () => void; version: string }) {
  const [tab, setTab] = useState<Tab>("coach");
  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#0b0916] text-amber-50">
      <div className="mx-auto flex h-full w-full max-w-2xl flex-col">
        <header className="flex items-center gap-2 border-b border-white/10 bg-[#14101f]/90 px-3 py-2">
          <button
            onClick={onExit}
            aria-label="Back to menu"
            className="rounded-lg border border-white/10 bg-white/5 p-2 text-amber-100 active:scale-95"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="font-title truncate text-lg font-black text-amber-200">Learn Chess</div>
            <div className="truncate text-[10px] uppercase tracking-[0.25em] text-stone-500">coach · dictionary · about</div>
          </div>
        </header>

        <nav className="grid grid-cols-3 gap-1 border-b border-white/10 bg-[#12101c] p-1.5">
          {([
            ["coach", Bot, "Coach"],
            ["dictionary", BookOpen, "Dictionary"],
            ["about", Info, "About"],
          ] as const).map(([id, Icon, label]) => (
            <button
              key={id}
              onClick={() => { sfx.select(); setTab(id); }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition",
                tab === id ? "bg-amber-300/20 text-amber-100" : "text-stone-400 hover:text-amber-100",
              )}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {tab === "coach" && <CoachTab />}
          {tab === "dictionary" && <DictionaryTab />}
          {tab === "about" && <AboutTab version={version} />}
        </div>
      </div>
    </div>
  );
}

function CoachTab() {
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [draft, setDraft] = useState("");
  const [showCourse, setShowCourse] = useState(false);
  const [openLesson, setOpenLesson] = useState<number | null>(0);
  const end = useRef<HTMLDivElement>(null);

  const ask = (question: string) => {
    const text = question.trim();
    if (!text) return;
    sfx.select();
    const answer = askCoach(text);
    setMessages((m) => [...m, { from: "you", text }, { from: "coach", title: answer.title, text: answer.body, suggestions: answer.suggestions }]);
    setDraft("");
    setTimeout(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 40);
  };

  return (
    <div className="space-y-3">
      {messages.map((m, i) => (
        <div key={i} className={cn("flex", m.from === "you" ? "justify-end" : "justify-start")}>
          <div
            className={cn(
              "max-w-[92%] rounded-2xl border px-3 py-2 text-[13px] leading-relaxed whitespace-pre-line",
              m.from === "you"
                ? "border-amber-200/30 bg-amber-300/15 text-amber-50"
                : "border-white/10 bg-white/5 text-stone-200",
            )}
          >
            {m.title && (
              <div className="mb-1 flex items-center gap-1.5 text-sm font-black text-amber-200">
                <Sparkles size={14} /> {m.title}
              </div>
            )}
            {m.text}
            {m.from === "coach" && m.suggestions && m.suggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {m.suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => ask(s)}
                    className="rounded-full border border-amber-200/30 bg-black/30 px-2 py-1 text-[11px] font-semibold text-amber-100 hover:border-amber-200/70"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}
      <div ref={end} />

      <form
        onSubmit={(e) => { e.preventDefault(); ask(draft); }}
        className="sticky bottom-0 flex gap-2 rounded-2xl border border-white/10 bg-[#14101f]/95 p-2"
      >
        <input
          aria-label="Ask the coach"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ask about any rule, piece or tactic…"
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm outline-none placeholder:text-stone-500 focus:border-amber-300"
        />
        <Btn type="submit" variant="gold" disabled={!draft.trim()} aria-label="Send question">
          <Send size={16} />
        </Btn>
      </form>

      <Panel className="p-0">
        <button
          onClick={() => { sfx.select(); setShowCourse((v) => !v); }}
          className="flex w-full items-center gap-2 px-3 py-2.5 text-left"
        >
          <GraduationCap size={16} className="text-amber-200" />
          <span className="flex-1 text-sm font-bold text-amber-100">The 10-lesson course</span>
          <span className="text-[11px] text-stone-400">step by step</span>
          <ChevronDown size={16} className={cn("text-stone-400 transition", showCourse && "rotate-180")} />
        </button>
        {showCourse && (
          <div className="space-y-1.5 border-t border-white/10 p-2">
            {LESSONS.map((lesson, i) => (
              <div key={lesson.title} className="rounded-xl border border-white/10 bg-black/25">
                <button
                  onClick={() => { sfx.select(); setOpenLesson(openLesson === i ? null : i); }}
                  className="flex w-full items-center gap-2 px-2.5 py-2 text-left"
                >
                  <span className="flex-1 text-[12px] font-bold text-amber-100">{lesson.title}</span>
                  <span className="hidden text-[10px] text-stone-500 sm:block">{lesson.goal}</span>
                  <ChevronDown size={14} className={cn("text-stone-500 transition", openLesson === i && "rotate-180")} />
                </button>
                {openLesson === i && (
                  <ol className="list-decimal space-y-1 border-t border-white/10 px-6 py-2 text-[12px] text-stone-300">
                    {lesson.steps.map((s) => <li key={s}>{s}</li>)}
                  </ol>
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function DictionaryTab() {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<Category | "All">("All");
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => searchDictionary(query, cat), [query, cat]);

  return (
    <div className="space-y-2">
      <div className="sticky top-0 z-10 space-y-2 bg-[#0b0916]/95 pb-1">
        <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/40 px-3">
          <Search size={15} className="text-stone-400" />
          <input
            aria-label="Search the dictionary"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 100+ chess words…"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-stone-500"
          />
          {query && <button onClick={() => setQuery("")} className="text-[11px] font-bold text-stone-400">clear</button>}
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1">
          {(["All", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              onClick={() => { sfx.select(); setCat(c); }}
              className={cn(
                "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold transition",
                cat === c ? "border-amber-300 bg-amber-300/20 text-amber-100" : "border-white/10 bg-white/5 text-stone-400",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-stone-500">
          {list.length} of {DICTIONARY.length} entries
        </div>
      </div>

      <div className="space-y-1.5">
        {list.map((e) => (
          <div key={`${e.cat}-${e.term}`} className="overflow-hidden rounded-xl border border-white/10 bg-white/5">
            <button
              onClick={() => { sfx.select(); setOpen(open === `${e.cat}-${e.term}` ? null : `${e.cat}-${e.term}`); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left"
            >
              <span className="flex-1 text-[13px] font-bold text-amber-100">{e.term}</span>
              <span className="text-[9px] uppercase tracking-wider text-stone-500">{e.cat}</span>
              <ChevronDown size={14} className={cn("text-stone-500 transition", open === `${e.cat}-${e.term}` && "rotate-180")} />
            </button>
            {open === `${e.cat}-${e.term}` && (
              <div className="border-t border-white/10 px-3 py-2 text-[12px] leading-relaxed text-stone-300">
                {e.def}
                {e.ex && <div className="mt-1 font-mono text-[11px] text-emerald-300/90">{e.ex}</div>}
              </div>
            )}
          </div>
        ))}
        {list.length === 0 && <div className="py-8 text-center text-sm text-stone-500">Nothing matches “{query}”.</div>}
      </div>
    </div>
  );
}

function AboutTab({ version }: { version: string }) {
  return (
    <div className="space-y-3 text-[13px] leading-relaxed text-stone-300">
      <Panel>
        <div className="font-title text-xl font-black text-amber-200">Battle Chess 3D</div>
        <div className="mt-0.5 text-[11px] uppercase tracking-[0.25em] text-stone-500">version {version}</div>
        <p className="mt-2">
          A 3D chess game where every capture is a fight: the pieces leave their squares, clash, and the loser
          falls off the board. Play the bot, a friend on the same device, or someone online.
        </p>
      </Panel>

      <Panel>
        <div className="mb-1 flex items-center gap-1.5 font-bold text-amber-100"><Bot size={15} /> The coach</div>
        <p>
          The Coach tab is a built-in chess teacher. It answers questions in plain words — pieces, rules,
          castling, promotion, tactics, plans, endgames — and it can walk you through a ten-lesson course.
          It works without a connection, because every answer is stored inside the game.
        </p>
      </Panel>

      <Panel>
        <div className="mb-1 flex items-center gap-1.5 font-bold text-amber-100"><BookOpen size={15} /> The dictionary</div>
        <p>
          Over a hundred terms with examples, from “en passant” to “Lucena position”. Search it, or browse by
          category: Pieces, Rules, Tactics, Strategy, Endgame, Notation and Culture.
        </p>
      </Panel>

      <Panel>
        <div className="mb-1 font-bold text-amber-100">Playing a friend</div>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Sign in (Settings → Account) on both devices — the same login works in the app and on the site.</li>
          <li>Share your friend code; they add it once under Friends.</li>
          <li>When you are both online, tap Invite on their name, or send your room code.</li>
          <li>Anyone can watch a live match from the Friends screen.</li>
        </ol>
      </Panel>

      <Panel>
        <div className="mb-1 font-bold text-amber-100">Credits</div>
        <p>
          Built with three.js, chess.js, React and the MQTT relays that carry online play.
          Rules of chess by FIDE. Character designs, worlds and sounds made for this game.
        </p>
      </Panel>
    </div>
  );
}
