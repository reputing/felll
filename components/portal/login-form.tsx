"use client";
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function LoginForm({ next }: { next: string }) {
  const [handle, setHandle] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ handle, password }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
    if (res?.ok) {
      window.location.assign(next);
      return;
    }
    setBusy(false);
    setError(body?.error || "couldn’t sign you in, try again");
  }

  // written on the order slip: ink on paper in every flavour
  const field = "h-12 w-full rounded-xl border-2 border-[rgb(58_27_39/.2)] bg-white/70 px-4 text-[15px] font-bold text-[#3a1b27] outline-none transition placeholder:text-[#8a6575] focus:border-[#c4173f] focus:bg-white";
  return (
    <form onSubmit={submit} className="flex flex-col gap-2.5">
      <label className="sr-only" htmlFor="handle">kuro handle</label>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-[14px] font-medium text-[#8a6575]">@</span>
        <input id="handle" autoComplete="username" spellCheck={false} value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="your kuro handle" className={cn(field, "pl-9")} />
      </div>
      <label className="sr-only" htmlFor="password">password</label>
      <div className="relative">
        <KeyRound className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#8a6575]" />
        <input id="password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" className={cn(field, "pl-10 pr-12")} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-[#8a6575] hover:bg-[rgb(58_27_39/.07)] hover:text-[#a81f53]">
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {error && <p role="alert" className="rounded-xl border-2 border-dashed border-[#c4173f] px-3.5 py-2.5 text-[13px] font-extrabold text-[#8f0f2d] animate-in fade-in">{error}</p>}
      <button disabled={busy || !handle || !password} className="group mt-1 flex h-12 items-center justify-center gap-2 rounded-full border-2 border-[#3a1b27] text-[15px] font-extrabold text-[#3a1b27] transition hover:-translate-y-0.5 hover:bg-[#3a1b27] hover:text-[#fff6ea] disabled:translate-y-0 disabled:border-[rgb(58_27_39/.25)] disabled:bg-transparent disabled:text-[#8a6575]">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <>Sign in with password <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></>}
      </button>
    </form>
  );
}
