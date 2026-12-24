"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as Sheet from "@radix-ui/react-dialog";
import { BookOpen, CalendarDays, Clapperboard, Film, Home, LayoutGrid, MessageCircle, Sparkles, Trophy, Users, Bookmark, Inbox } from "lucide-react";
import { Cherry } from "@/components/bake/art";
import { cn } from "@/lib/utils";

// The phone's navigation is a cake plate with a scalloped edge: the four places people go most, and a sheet for the rest. The
// place you are on rises in a dome of glaze. Hidden from lg up, and on the watch page, where the picture needs the whole screen.
const MAIN = [
  { href: "/home", label: "Explore", Icon: Home },
  { href: "/browse", label: "Anime", Icon: Clapperboard },
  { href: "/manga", label: "Manga", Icon: BookOpen },
  { href: "/movies", label: "Movies", Icon: Film },
];
const MORE = [
  { href: "/rankings", label: "Rankings", Icon: Trophy },
  { href: "/seasonal", label: "Seasonal", Icon: Sparkles },
  { href: "/schedule", label: "Schedule", Icon: CalendarDays },
  { href: "/rooms", label: "Watch rooms", Icon: Users },
  { href: "/community", label: "Community", Icon: MessageCircle },
  { href: "/box", label: "My box", Icon: Bookmark },
  { href: "/requests", label: "Requests", Icon: Inbox },
];

export function MobileDock() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  if (/^\/(watch|shh)(\/|$)/.test(path)) return null;
  const idx = MAIN.findIndex((n) => path === n.href || path.startsWith(n.href + "/"));
  const moreOn = idx < 0 && MORE.some((n) => path === n.href || path.startsWith(n.href + "/"));
  const slot = moreOn ? 4 : idx; // which of the five slots rises (-1: none)
  const item = (on: boolean) => cn("relative z-10 flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11.5px] font-extrabold transition-colors", on ? "text-ganache-ink" : "text-plum-body");
  return (
    <>
      <nav aria-label="main" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 lg:hidden">
        <div className="pointer-events-auto relative drop-shadow-[0_-6px_14px_rgb(0_0_0/.25)]">
          <div className="scallop-top bg-plate pt-[9px]">
            <div className="relative mx-auto grid max-w-[480px] grid-cols-5 px-2 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))]">
              {slot >= 0 && (
                <span aria-hidden className="absolute bottom-[max(8px,env(safe-area-inset-bottom))] left-2 top-1.5 w-[calc((100%-16px)/5)] transition-transform duration-500 ease-[cubic-bezier(.3,1.5,.4,1)]" style={{ transform: `translateX(${slot * 100}%)` }}>
                  <span className="absolute inset-x-1 bottom-0 top-0 rounded-[999px_999px_18px_18px/46px_46px_18px_18px] bg-ganache shadow-press" />
                </span>
              )}
              {MAIN.map(({ href, label, Icon }, i) => (
                <Link key={href} href={href} aria-current={i === idx ? "page" : undefined} className={item(i === idx)}>
                  <Icon className="size-[21px]" strokeWidth={i === idx ? 2.6 : 2.1} />{label}
                  {i === idx && <Cherry className="absolute -top-3 right-[18%] size-[18px] rotate-12" />}
                </Link>
              ))}
              <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={item(moreOn)}>
                <LayoutGrid className="size-[21px]" strokeWidth={moreOn ? 2.6 : 2.1} />More
                {moreOn && <Cherry className="absolute -top-3 right-[18%] size-[18px] rotate-12" />}
              </button>
            </div>
          </div>
        </div>
      </nav>
      <Sheet.Root open={open} onOpenChange={setOpen}>
        <Sheet.Portal>
          <Sheet.Overlay className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-[3px] data-[state=open]:animate-in data-[state=open]:fade-in" />
          <Sheet.Content className="fixed inset-x-0 bottom-0 z-[71] outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom">
            <div className="scallop-top bg-cream-card px-4 pb-[max(22px,env(safe-area-inset-bottom))] pt-5">
              <Sheet.Title className="px-1 font-display text-[24px] text-frost-text">more places</Sheet.Title>
              <Sheet.Description className="sr-only">Other sections of cupcake</Sheet.Description>
              <div className="mt-3 grid grid-cols-3 gap-2.5">
                {MORE.map(({ href, label, Icon }) => {
                  const on = path === href || path.startsWith(href + "/");
                  return (
                    <Link key={href} href={href} onClick={() => setOpen(false)}
                      className={cn("flex min-h-[86px] flex-col items-center justify-center gap-1.5 rounded-[999px_999px_20px_20px/52px_52px_20px_20px] border-1.5 px-2 text-center text-[12.5px] font-extrabold", on ? "border-transparent bg-ganache text-ganache-ink" : "border-line bg-paper")}>
                      <Icon className="size-6" strokeWidth={2.1} />{label}
                    </Link>
                  );
                })}
              </div>
            </div>
          </Sheet.Content>
        </Sheet.Portal>
      </Sheet.Root>
    </>
  );
}
