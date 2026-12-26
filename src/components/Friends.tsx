import { useMemo, useState } from "react";
import { BookOpen, Check, Copy, Eye, LogIn, Play, Send, UserPlus, UserRoundX, Users, X } from "lucide-react";
import type { Social, SocialView } from "../game/social";
import { prettyCode } from "../game/social";
import { cleanCode, validCode } from "../game/room";
import { sfx } from "../audio";
import { Btn, Panel } from "./ui";
import { cn } from "../utils/cn";

/** Friends list, friend codes, duel invites and match spectating. */
export function Friends({
  social, view, myRoomCode, onWatch, onBack, onAccount, onLearn,
}: {
  social: Social;
  view: SocialView;
  myRoomCode: string | null;
  onWatch: (code: string) => void;
  onBack: () => void;
  onAccount?: () => void;
  onLearn?: () => void;
}) {
  const [name, setName] = useState(view.me.name);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [watchCode, setWatchCode] = useState("");
  const [watchError, setWatchError] = useState("");
  const [invited, setInvited] = useState("");

  const onlineCount = useMemo(() => view.friends.filter((f) => view.online[f.id]).length, [view]);
  const signedIn = social.signedIn;

  const copyCode = async () => {
    const text = prettyCode(view.me.id);
    try { await navigator.clipboard.writeText(text); setCopied(true); }
    catch { setCopied(false); }
  };

  const add = () => {
    const res = social.addFriend(code);
    if (!res.ok) { setError(res.error ?? "Could not add that friend."); return; }
    sfx.select(); setError(""); setCode("");
  };

  const watch = () => {
    const value = cleanCode(watchCode);
    if (!validCode(value)) { setWatchError("Room codes are 6 characters."); return; }
    setWatchError(""); onWatch(value);
  };

  return (
    <div className="flex h-dvh w-full flex-col bg-[#0b0916] text-amber-50">
      <div className="mx-auto flex h-full w-full max-w-lg flex-col gap-2 p-3">
        <header className="flex shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-amber-300/30 bg-amber-300/10">
              <Users size={17} className="text-amber-200" />
            </span>
            <div>
              <div className="font-title text-lg font-black text-amber-200">Friends</div>
              <div className="text-[11px] text-stone-400">
                {view.friends.length} saved · {onlineCount} online · {view.status === "online" ? "connected" : view.status}
              </div>
            </div>
          </div>
          <div className="flex gap-1">
            {onLearn && <Btn onClick={() => { sfx.select(); onLearn(); }} aria-label="Learn"><BookOpen size={15} /></Btn>}
            <Btn onClick={onBack} aria-label="Close"><X size={15} /></Btn>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pb-2">
          {!signedIn && onAccount && (
            <button
              onClick={() => { sfx.select(); onAccount(); }}
              className="flex w-full items-center gap-2 rounded-xl border border-amber-300/30 bg-amber-300/10 p-2 text-left"
            >
              <LogIn size={16} className="text-amber-200" />
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-bold text-amber-100">Sign in to keep your friends everywhere</span>
                <span className="block text-[10px] text-stone-400">guest lists only live on this device</span>
              </span>
              <span className="text-[11px] font-bold text-amber-200">Sign in</span>
            </button>
          )}

          {view.invites.length > 0 && (
            <Panel className="p-2">
              <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-emerald-300">Duel invites</div>
              <div className="space-y-1">
                {view.invites.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 p-2">
                    <div className="min-w-0 text-xs">
                      <div className="truncate font-bold text-amber-100">{inv.fromName}</div>
                      <div className="text-[10px] text-stone-400">wants a duel · room {inv.code}</div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Btn onClick={() => { sfx.select(); social.dismissInvite(inv.id); onWatch(inv.code); }}><Eye size={14} className="mr-1 inline" /> Watch</Btn>
                      <Btn variant="gold" onClick={() => { sfx.select(); social.dismissInvite(inv.id); window.location.href = `${window.location.pathname}?room=${inv.code}`; }}>
                        <Play size={14} className="mr-1 inline" /> Join
                      </Btn>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          <Panel className="p-2">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-stone-400">Your name</div>
            <div className="flex gap-1">
              <input
                aria-label="Your display name"
                value={name}
                maxLength={18}
                onChange={(e) => setName(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-sm text-amber-50 outline-none focus:border-amber-300"
              />
              <Btn onClick={() => social.setName(name)}>Save</Btn>
            </div>
            <div className="mt-2 mb-1 text-[10px] font-bold uppercase tracking-widest text-stone-400">Your friend code</div>
            <div className="flex items-center gap-2">
              <div data-testid="my-friend-code" className="flex-1 select-text rounded-lg bg-black/45 px-2 py-1.5 text-center font-mono text-base tracking-[0.2em] text-amber-200">{prettyCode(view.me.id)}</div>
              <Btn onClick={() => void copyCode()}>
                {copied ? <Check size={14} className="mr-1 inline" /> : <Copy size={14} className="mr-1 inline" />}
                {copied ? "Copied" : "Copy"}
              </Btn>
            </div>
            <p className="mt-1 text-[10px] leading-snug text-stone-500">
              {signedIn ? "This code comes from your account, so it is the same in the app and on the site." : "Send this to a friend so they can add you. Sign in to keep it across devices."}
            </p>

            <div className="mt-2 flex gap-1">
              <input
                aria-label="Friend code"
                value={code}
                placeholder="ABCD-1234"
                onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(""); }}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-center font-mono text-sm uppercase tracking-[0.2em] text-amber-50 outline-none placeholder:tracking-normal placeholder:text-stone-500 focus:border-amber-300"
              />
              <Btn variant="gold" onClick={add} disabled={!code.trim()}>
                <UserPlus size={14} className="mr-1 inline" /> Add
              </Btn>
            </div>
            {error && <div className="mt-1 text-[11px] text-red-300" role="alert">{error}</div>}
          </Panel>

          <Panel className="p-2">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-stone-400">Your friends</div>
            {view.friends.length === 0 && <p className="py-2 text-center text-xs text-stone-400">No friends yet — add one with their code above.</p>}
            <div className="space-y-1">
              {view.friends.map((f) => {
                const online = !!view.online[f.id];
                const room = view.rooms[f.id] ?? null;
                return (
                  <div key={f.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 p-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-amber-100">
                        <span className={cn("h-2 w-2 rounded-full", online ? "bg-emerald-400" : "bg-stone-600")} />
                        <span className="truncate">{f.name}</span>
                      </div>
                      <div className="text-[10px] text-stone-400">{online ? (room ? `in a match · ${room}` : "online") : "offline"}</div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {room && <Btn onClick={() => { sfx.select(); onWatch(room); }}><Eye size={14} className="mr-1 inline" /> Watch</Btn>}
                      <Btn
                        variant="gold"
                        disabled={!myRoomCode || !online}
                        onClick={() => { if (myRoomCode) { sfx.select(); social.invite(f.id, myRoomCode); setInvited(f.id); setTimeout(() => setInvited(""), 2500); } }}
                        title={!myRoomCode ? "Create an online room first" : !online ? "They are offline" : "Invite to your room"}
                      >
                        {invited === f.id ? <Check size={14} className="mr-1 inline" /> : <Send size={14} className="mr-1 inline" />}
                        {invited === f.id ? "Sent" : "Invite"}
                      </Btn>
                      <Btn onClick={() => social.removeFriend(f.id)} aria-label={`Remove ${f.name}`}><UserRoundX size={14} /></Btn>
                    </div>
                  </div>
                );
              })}
            </div>
            {!myRoomCode && <p className="mt-2 text-[10px] text-stone-500">Tip: create a room in Online, then come back here to invite friends with one tap.</p>}
          </Panel>

          <Panel className="p-2">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-stone-400">Watch a match</div>
            <div className="flex gap-1">
              <input
                aria-label="Room code to watch"
                value={watchCode}
                placeholder="Room code"
                onChange={(e) => { setWatchCode(cleanCode(e.target.value)); setWatchError(""); }}
                className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-2 py-1.5 text-center font-mono text-sm uppercase tracking-[0.2em] text-amber-50 outline-none placeholder:tracking-normal placeholder:text-stone-500 focus:border-amber-300"
              />
              <Btn onClick={watch} disabled={!validCode(watchCode)}><Eye size={14} className="mr-1 inline" /> Watch</Btn>
            </div>
            {watchError && <div className="mt-1 text-[11px] text-red-300">{watchError}</div>}
            <p className="mt-1 text-[10px] leading-snug text-stone-500">Spectators see the live board and the room chat, and cannot move pieces.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
