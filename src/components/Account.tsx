import { useState } from "react";
import { ArrowLeft, KeyRound, LogIn, LogOut, ShieldCheck, UserPlus, Users } from "lucide-react";
import { Btn, Panel } from "./ui";
import { sfx } from "../audio";
import { cn } from "../utils/cn";
import { prettyCode } from "../game/social";

export type AccountResult = { error?: string };

/** Sign in / create an account — the same account works in the app and on the site. */
export function AccountScreen({
  name, id, onSignIn, onRegister, onSignOut, onBack, onFriends,
}: {
  name: string | null;
  id: string | null;
  onSignIn: (name: string, password: string) => Promise<AccountResult>;
  onRegister: (name: string, password: string) => Promise<AccountResult>;
  onSignOut: () => void;
  onBack: () => void;
  onFriends: () => void;
}) {
  const [tab, setTab] = useState<"login" | "create">("login");
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (busy) return;
    sfx.select();
    setBusy(true); setError("");
    const res = tab === "login" ? await onSignIn(user, pass) : await onRegister(user, pass);
    setBusy(false);
    if (res.error) setError(res.error);
    else setPass("");
  };

  return (
    <div className="relative h-dvh w-full overflow-y-auto bg-[#0b0916] text-amber-50">
      <div className="mx-auto w-full max-w-md p-4">
        <header className="mb-3 flex items-center gap-2">
          <button onClick={onBack} aria-label="Back" className="rounded-lg border border-white/10 bg-white/5 p-2 active:scale-95">
            <ArrowLeft size={18} />
          </button>
          <h1 className="font-title text-2xl font-black text-amber-200">Account</h1>
        </header>

        {name && id ? (
          <Panel className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-full border border-amber-300/40 bg-amber-300/15 text-lg font-black text-amber-100">
                {name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <div className="truncate font-title text-lg font-bold text-amber-100">{name}</div>
                <div className="flex items-center gap-1 text-[11px] text-emerald-300"><ShieldCheck size={12} /> signed in</div>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/30 p-3 text-center">
              <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-stone-400">Your friend code</div>
              <div className="font-title select-text text-3xl font-black tracking-[0.2em] text-amber-200">{prettyCode(id)}</div>
              <div className="mt-0.5 text-[10px] text-stone-500">same code in the app and on the site</div>
            </div>

            <Btn variant="gold" className="w-full" onClick={onFriends}><Users size={15} className="mr-1 inline" /> Friends list</Btn>
            <Btn className="w-full" onClick={() => { sfx.select(); onSignOut(); }}><LogOut size={15} className="mr-1 inline" /> Sign out</Btn>
          </Panel>
        ) : (
          <Panel className="space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1">
              {([["login", "Log in"], ["create", "Create account"]] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => { sfx.select(); setTab(id); setError(""); }}
                  className={cn("rounded-lg px-2 py-2 text-xs font-bold transition", tab === id ? "bg-amber-300/20 text-amber-100" : "text-stone-400")}
                >
                  {label}
                </button>
              ))}
            </div>

            <form
              className="space-y-2"
              onSubmit={(e) => { e.preventDefault(); void submit(); }}
            >
              <label className="block text-[11px] font-bold uppercase tracking-widest text-stone-400">Username</label>
              <input
                aria-label="Username"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={16}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm outline-none focus:border-amber-300"
                placeholder="your name"
              />
              <label className="block text-[11px] font-bold uppercase tracking-widest text-stone-400">Password</label>
              <input
                aria-label="Password"
                type="password"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                autoComplete={tab === "login" ? "current-password" : "new-password"}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm outline-none focus:border-amber-300"
                placeholder={tab === "create" ? "at least 4 characters" : "your password"}
              />
              {error && <p className="text-xs text-red-300" role="alert">{error}</p>}
              <Btn type="submit" variant="gold" className="w-full py-2.5" disabled={busy || !user.trim() || !pass}>
                {busy ? "Connecting…" : tab === "login"
                  ? <><LogIn size={15} className="mr-1 inline" /> Log in</>
                  : <><UserPlus size={15} className="mr-1 inline" /> Create my account</>}
              </Btn>
            </form>

            <p className="text-[11px] leading-relaxed text-stone-400">
              <KeyRound size={11} className="mr-1 inline" />
              Your password is never sent anywhere: only a salted PBKDF2 digest is stored, on the same relays the
              online games use. Use any name you like — do not reuse an important password.
            </p>
            <p className="text-[11px] text-stone-400">
              Playing as a guest? You can still play online and use a friend code — but the friend list is only kept on
              this device until you sign in.
            </p>
          </Panel>
        )}
      </div>
    </div>
  );
}
