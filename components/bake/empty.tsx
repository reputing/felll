import { cn } from "@/lib/utils";

/** Nothing here yet: an empty plate with a few crumbs, and a note taped beside it. */
export function EmptyPlate({ title, children, className }: { title: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-5 px-3 py-8 sm:flex-row sm:gap-10", className)}>
      <svg viewBox="0 0 160 110" width="170" aria-hidden className="flex-none">
        <ellipse cx="80" cy="96" rx="66" ry="9" fill="#000" opacity=".25" />
        <ellipse cx="80" cy="78" rx="74" ry="24" fill="var(--plate)" stroke="var(--plate-rim)" strokeWidth="3" />
        <ellipse cx="80" cy="76" rx="52" ry="15" fill="none" stroke="var(--plate-rim)" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" />
        <path d="M52 76l7-5 6 3-5 5zM90 82l8-3 3 5-7 3zM77 70l5-4 4 4-3 3zM108 73l4-3 3 3-3 2zM40 82l3-2 3 2-3 2z" fill="#e3ab63" />
        <path d="M60 84c8-3 14 2 22-1s14 0 16 2c-8 4-30 5-38-1z" fill="var(--frost)" opacity=".85" />
        {/* the cake fork, set down after the last bite */}
        <g stroke="#e6d3da" strokeLinecap="round" fill="none" transform="rotate(34 134 50)">
          <path d="M128 16v13M134 16v13M140 16v13M128 29c0 6 2.5 8 6 8s6-2 6-8" strokeWidth="2.8" />
          <path d="M134 37v38" strokeWidth="4.6" />
        </g>
      </svg>
      <div className="paper relative max-w-[380px] -rotate-[1.2deg] rounded-md px-6 pb-5 pt-6 text-center shadow-lift sm:text-left">
        <span aria-hidden className="tape -top-3 left-1/2 -translate-x-1/2 -rotate-2" />
        <p className="font-display text-[24px] leading-[1.08]">{title}</p>
        {children && <div className="mt-1.5 text-[14.5px] font-semibold leading-relaxed text-[var(--ink-2)]">{children}</div>}
      </div>
    </div>
  );
}
