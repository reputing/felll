import { ArrowRight, Radio } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { currentUser, KNOWN_COOKIE, revokedNotice, SESSION_COOKIE, safeNext } from "@/lib/auth";
import { all, env } from "@/lib/db";
import { jikanOr, normAnime } from "@/lib/jikan";
import { kuroConfig } from "@/lib/kuro";
import { compact } from "@/lib/utils";
import { LoginForm } from "@/components/portal/login-form";
import { SecretGate } from "@/components/portal/secret-gate";
import { DisplayCase } from "@/components/portal/poster-wall";
import { Avatar } from "@/components/avatar";
import { FrostStage } from "@/components/bake/frosting/stage";
import { Cherry } from "@/components/bake/art";

// Looks like an outage until the secret key is pressed (components/portal/secret-gate.tsx), so it is not for search engines either.
// The sign-in can pose as an outage page ("503 Service Unavailable") that a secret key opens (components/portal/secret-gate.tsx). It is
// switched OFF for now; set PORTAL_DISGUISE=1 (a var in wrangler.jsonc) to bring it back.
const DOWN = "The server is temporarily unable to service your request due to maintenance downtime or capacity problems. Please try again later.";
// read like the site's other settings (Cloudflare variables first, then the process environment), so it works in dev and on the Worker
const disguised = async () => ((await env()).PORTAL_DISGUISE ?? process.env.PORTAL_DISGUISE) === "1";
export async function generateMetadata() {
  if (!(await disguised())) return { title: "The portal" };
  return {
    title: { absolute: "503 Service Unavailable" },
    description: DOWN,
    robots: { index: false, follow: false },
    openGraph: { title: "503 Service Unavailable", description: DOWN, siteName: "", images: [] },
    twitter: { title: "503 Service Unavailable", description: DOWN, images: [] },
  };
}

const ERRORS: Record<string, string> = {
  expired: "That sign-in link expired. Give it another go.",
  used: "That sign-in link was already used. Give it another go.",
  no_account: "We couldn’t find that kuro account.",
  key: "kuro and this site disagree on the sign-in key, so the link was refused. Use your handle and password for now; it's being fixed.",
  no_backend: "This site can't look up kuro profiles yet. Use your handle and password for now.",
  plus_only: "cupcake is open to kuro+ members right now.",
  sso_off: "One-click sign-in isn’t set up yet. Use your handle and password below.",
};

// what's inside, written up on the menu board
const MENU = [
  ["watch together-ish", "see who’s on the same episode"],
  ["rate everything", "1 to 10, with the crowd’s take"],
  ["episode threads", "spoiler tags included"],
  ["drop timers", "every airing show, live"],
  ["your box", "lists, favourites, history"],
  ["your page", "banner, showcase, skins"],
] as const;

type Props = { searchParams: Promise<{ next?: string; error?: string; sso?: string; bye?: string; out?: string }> };

export default async function Portal({ searchParams }: Props) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await currentUser()) redirect(next);
  // Someone who has signed in on this browser before (or whose session was just ended, here or from another device) is a member, not a
  // stranger: they get the real sign-in, never the "unavailable" page.
  const jar = await cookies();
  const returning = jar.has(KNOWN_COOKIE) || jar.has(SESSION_COOKIE) || !!sp.bye;
  // A device that was signed out from another device gets the "unavailable" page, not the sign-in: its cookies are cleared and it is
  // a stranger again (app/api/auth/revoked).
  if (await revokedNotice()) redirect("/api/auth/revoked");

  const [wall, stats, faces, cfg] = await Promise.all([
    jikanOr<{ data: unknown[] }>("/top/anime?filter=airing&limit=25&sfw=true", { data: [] }, 3600),
    all<{ online: number; members: number; ratings: number }>(
      `select (select count(*) from presence where updated_at > unixepoch() - 90) as online,
              (select count(*) from users) as members,
              (select count(*) from library where score is not null) as ratings`,
    ).catch(() => []),
    all<{ handle: string; avatar_url: string | null }>(
      "select handle, avatar_url from users order by last_seen desc limit 5",
    ).catch(() => []),
    kuroConfig(),
  ]);
  const posters = (wall.data ?? []).map(normAnime);
  const s = stats[0] ?? { online: 0, members: 0, ratings: 0 };
  const error = sp.error ? ERRORS[sp.error] : sp.sso ? "You’re not signed in on kuro yet. Sign in there, or use your handle below." : null;
  const dev = process.env.NODE_ENV !== "production";

  const page = (
    <main className="min-h-svh">
      {/* the whole front of the shop is one slab of frosting: drag a finger through it */}
      <FrostStage text="cupcake" box={[0.06, 0.08, 0.46, 0.22]} align="left" seed={12} className="min-h-svh">
        <div className="relative mx-auto grid w-full max-w-[1180px] gap-x-14 gap-y-8 px-4 pb-6 pt-10 sm:px-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,.92fr)] lg:pt-12">
          <div className="min-w-0 lg:col-start-1">
            <div data-frost-box className="flex h-[108px] items-center sm:h-[170px] lg:h-[200px]">
              <p className="piped-fallback font-display text-[clamp(64px,10vw,140px)] leading-none text-[var(--fr-icing)]">cupcake</p>
            </div>
            <h1 data-frost-clear className="max-w-[18ch] font-display text-[clamp(28px,3.6vw,46px)] leading-[1.06] text-[var(--fr-icing)] drop-shadow-[0_3px_0_rgb(0_0_0/.18)]">
              every anime on your list, in one little box.
            </h1>
            <p data-frost-clear className="mt-3 max-w-[46ch] text-pretty text-[15.5px] font-bold leading-relaxed text-[var(--fr-icing)]">
              Pick up where you left off, keep up with what&apos;s airing, and watch it together with the rest of kuro. Sign in with your kuro account to come in.
            </p>
          </div>

          {/* the order slip */}
          <div data-nosmear className="relative mx-auto w-full max-w-[440px] select-text self-start drop-shadow-[0_28px_30px_rgb(30_0_14/.45)] lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <span aria-hidden className="tape -top-3 left-1/2 -translate-x-1/2 rotate-2" />
            <section className="paper paper-torn flex rotate-[.6deg] flex-col gap-4 rounded-t-[14px] px-5 pb-8 pt-7 sm:px-7">
              <div className="flex items-center justify-between gap-3 font-hand text-[20px] leading-none text-[var(--ink-2)]">
                <span>{compact(s.online)} in the shop right now</span>
                {faces.length > 0 && (
                  <span className="flex -space-x-2">
                    {faces.map((f) => <Avatar key={f.handle} src={f.avatar_url} name={f.handle} size={28} className="ring-2 ring-[#fff6ea]" />)}
                  </span>
                )}
              </div>
              <hr className="perforation" />
              <div>
                <h2 className="flex items-center gap-2 font-display text-[34px] leading-none text-[#a81f53]">step inside <Cherry className="size-7" /></h2>
                <p className="mt-1.5 text-[14px] font-bold text-[var(--ink-2)]">Sign in with the account you use on {cfg.url.replace(/^https?:\/\//, "")}.</p>
              </div>

              {error && <p role="alert" className="rounded-xl border-2 border-dashed border-[#c4173f] px-4 py-3 text-[13.5px] font-extrabold text-[#8f0f2d]">{error}</p>}
              {sp.bye && !error && <p className="rounded-xl bg-[rgb(58_27_39/.07)] px-4 py-3 text-[13.5px] font-extrabold">Signed out. See you soon.</p>}

              <Link
                href={`/api/auth/kuro?next=${encodeURIComponent(next)}`}
                prefetch={false}
                data-sprinkle
                className="group flex h-14 items-center justify-center gap-3 rounded-full bg-[#c4173f] text-[16px] font-extrabold text-white shadow-[0_5px_0_#850b29] transition hover:-translate-y-0.5 hover:shadow-[0_7px_0_#850b29] active:translate-y-1 active:shadow-none"
              >
                <span aria-hidden className="grid size-7 place-items-center rounded-full bg-white font-display text-[16px] text-[#c4173f]">k</span>
                Continue with kuro
                <ArrowRight className="size-4 transition group-hover:translate-x-1" />
              </Link>

              <div className="flex items-center gap-3 font-hand text-[19px] leading-none text-[var(--ink-2)]">
                <span className="perforation flex-1" /> or with your handle <span className="perforation flex-1" />
              </div>

              <LoginForm next={next} />

              {dev && (
                <form action="/api/auth/dev" method="post" className="flex gap-2 rounded-2xl border-2 border-dashed border-[rgb(58_27_39/.25)] p-2">
                  <input name="handle" placeholder="dev handle" className="h-9 min-w-0 flex-1 rounded-xl bg-white/70 px-3 text-[13px] font-semibold outline-none" />
                  <button className="h-9 rounded-xl bg-[var(--ink)] px-3 text-[12.5px] font-extrabold text-[#fff6ea]">Dev sign-in</button>
                </form>
              )}

              <a href={`${cfg.url}/?signup=1`} className="flex min-h-11 items-center justify-center gap-1.5 text-[14px] font-extrabold text-[#a81f53] underline decoration-wavy decoration-[1.5px] underline-offset-4 hover:text-[#8f0f2d]">
                <Radio className="size-4" /> Not on kuro yet? Join
              </a>
            </section>
          </div>

          {/* the menu board */}
          <section aria-label="what’s inside" data-nosmear className="w-full max-w-[540px] -rotate-[.8deg] self-end rounded-[20px] border-[9px] border-crust bg-[#22131a] px-5 py-4 text-[#fff1f5] shadow-[0_24px_36px_-20px_rgb(30_0_14/.8),inset_0_0_30px_rgb(0_0_0/.5)] lg:col-start-1">
            <h2 className="text-center font-hand text-[30px] leading-none text-[#ffd3e3]">on the menu</h2>
            <ul className="mt-2.5 flex flex-col gap-1">
              {MENU.map(([name, note]) => (
                <li key={name} className="flex flex-wrap items-baseline gap-x-2 font-hand leading-tight">
                  <span className="text-[21px]">{name}</span>
                  <span aria-hidden className="min-w-4 flex-1 -translate-y-1 border-b-2 border-dotted border-white/20" />
                  <span className="text-[17px] text-[#d9b8c6]">{note}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-dashed border-white/20 pt-2 text-center font-hand text-[18px] text-[#d9b8c6]">
              {compact(s.members)} {s.members === 1 ? "member" : "members"} · {compact(s.ratings)} {s.ratings === 1 ? "rating" : "ratings"} so far
            </p>
          </section>
        </div>
        <DisplayCase items={posters} />
      </FrostStage>
    </main>
  );
  return (await disguised())
    ? <SecretGate open={!sp.out && (returning || !!sp.error || !!sp.sso)} locked={!!sp.out}>{page}</SecretGate>
    : page;
}
