"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, Search } from "lucide-react";
import { SaveIcon } from "@/components/icons";
import { POPUP, POPUP_ITEM } from "@/components/ui/popup";
import { LiveDrip } from "@/components/bake/live-drip";
import { Cherry } from "@/components/bake/art";
import { set, useBox } from "@/lib/store";
import { cn, pad2 } from "@/lib/utils";
import { OnlinePill } from "./online-pill";
import { NotificationsBell } from "./notifications";
import { UserMenu, type MenuUser } from "./user-menu";

// The top of the cake: a band of glaze with its drips hanging over the page. The page you are on is a dollop of cream with a
// cherry on it.
const PRIMARY = [
  { href: "/home", label: "Explore" },
  { href: "/browse", label: "Anime" },
  { href: "/manga", label: "Manga" },
  { href: "/movies", label: "Movies" },
];
const MORE = [
  { href: "/schedule", label: "Schedule" },
  { href: "/seasonal", label: "Seasonal" },
  { href: "/rankings", label: "Rankings" },
  { href: "/rooms", label: "Watch rooms" },
  { href: "/community", label: "Community" },
  { href: "/work", label: "Work" },
  { href: "/browser", label: "Browser" },
  { href: "/shh", label: "Proxy" },
];

const navItem = "relative flex h-11 items-center gap-1 rounded-full px-3.5 text-[14.5px] font-extrabold whitespace-nowrap transition";

// The private AI corner (/shh) is intentionally NOT in the nav — it's secret,
// reached only by typing the URL. hideSlogan hides the cupcake.gg wordmark.
export function SiteHeader({ user, unread, hideSlogan }: { user: MenuUser; unread: number; hideSlogan?: boolean }) {
  const path = usePathname();
  const savedN = useBox((s) => Object.values(s.lib).filter((e) => e.status).length);
  const [scrolled, setScrolled] = useState(false);
  const on = (href: string) => path === href || path.startsWith(href + "/");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) {
        e.preventDefault();
        set({ palette: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("keydown", onKey); };
  }, []);

  return (
    <header className="sticky top-0 z-40">
      <div className="relative bg-ganache text-ganache-ink">
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-white/25 to-transparent" />
        <div className={cn("relative mx-auto flex max-w-[1560px] items-center gap-2 px-3 transition-[height] duration-300 sm:gap-3 sm:px-5", scrolled ? "h-[60px]" : "h-[64px] sm:h-[72px]")}>
          <Link href="/home" aria-label="cupcake.gg home" className="group flex flex-none items-center gap-2">
            <span className={cn("relative grid size-12 place-items-center rounded-full bg-cream-card shadow-[0_6px_14px_-6px_rgb(0_0_0/.5),inset_0_-3px_0_rgb(0_0_0/.08)] transition-all duration-300", !scrolled && "sm:size-[60px] sm:translate-y-1.5")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/cupcake.png" alt="" width={46} height={46} className={cn("size-9 group-hover:animate-jelly", !scrolled && "sm:size-11")} />
            </span>
            {!hideSlogan && (
              <span className="hidden font-display text-[26px] leading-none xl:inline">
                cupcake<span className="text-[18px] opacity-70">.gg</span>
              </span>
            )}
          </Link>
          <nav aria-label="main" className="ml-1 hidden items-center gap-1 lg:flex">
            {PRIMARY.map((n) => (
              <Link key={n.href} href={n.href} aria-current={on(n.href) ? "page" : undefined}
                className={cn(navItem, on(n.href) ? "bg-filling text-frost-ink shadow-press" : "hover:bg-white/18 hover:-rotate-2")}>
                {n.label}
                {on(n.href) && <Cherry className="absolute -top-2.5 right-0.5 size-[22px] rotate-12" />}
              </Link>
            ))}
            <Menu.Root modal={false}>
              <Menu.Trigger className={cn("group", navItem, MORE.some((n) => on(n.href)) ? "bg-filling text-frost-ink shadow-press" : "hover:bg-white/18")}>
                More <ChevronDown className="size-4 transition group-data-[state=open]:rotate-180" />
                {MORE.some((n) => on(n.href)) && <Cherry className="absolute -top-2.5 right-0.5 size-[22px] rotate-12" />}
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Content align="start" sideOffset={12} className={cn(POPUP, "w-[190px]")}>
                  {MORE.map((n) => (
                    <Menu.Item key={n.href} asChild className={POPUP_ITEM}>
                      <Link href={n.href}><span className="flex-1">{n.label}</span>{on(n.href) && <Check className="size-4" strokeWidth={3} />}</Link>
                    </Menu.Item>
                  ))}
                </Menu.Content>
              </Menu.Portal>
            </Menu.Root>
          </nav>
          <div className="hidden flex-1 md:block" />
          {/* the search box is an order ticket: notched at both ends */}
          <button type="button" onClick={() => set({ palette: true })}
            className="relative flex h-11 min-w-0 flex-1 items-center gap-2.5 overflow-hidden whitespace-nowrap bg-cream-card pl-5 pr-4 text-left text-[14px] font-bold text-plum-muted transition hover:text-plum md:flex-[0_1_300px]"
            style={{ borderRadius: 14, WebkitMaskImage: "radial-gradient(circle at 0 50%, #0000 8px, #000 8.5px), radial-gradient(circle at 100% 50%, #0000 8px, #000 8.5px)", WebkitMaskComposite: "source-in", maskImage: "radial-gradient(circle at 0 50%, #0000 8px, #000 8.5px), radial-gradient(circle at 100% 50%, #0000 8px, #000 8.5px)", maskComposite: "intersect" }}>
            <Search aria-hidden className="size-[18px] flex-none" strokeWidth={2.4} />
            <span className="truncate">What are we watching?</span>
            <kbd className="ml-auto hidden h-6 flex-none items-center rounded-lg border border-dashed border-line-hot px-[7px] font-mono text-[11.5px] md:flex">⌘K</kbd>
          </button>
          <div className="flex flex-none items-center gap-0.5 rounded-full bg-cream-card p-1 text-plum shadow-[inset_0_-3px_0_rgb(0_0_0/.08)] sm:gap-1">
            {/* The online count + who's-watching list is cramped on phones, so show it from sm up only. */}
            <div className="hidden md:block"><OnlinePill /></div>
            <Link href="/box" aria-label={`Your box, ${savedN} saved`} className="hidden h-10 items-center gap-1.5 rounded-full px-2.5 font-extrabold hover:bg-cream-tint hover:text-frost-text sm:flex">
              <SaveIcon on={savedN > 0} className="size-[18px]" /> <span className="font-mono text-[12.5px] text-frost-text">{pad2(savedN)}</span>
            </Link>
            <NotificationsBell unread={unread} />
            <UserMenu user={user} />
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-full -mt-px">
        <LiveDrip seed={7} base={3} min={3} max={path.startsWith("/watch") ? 9 : 22} every={64} />
      </div>
    </header>
  );
}
