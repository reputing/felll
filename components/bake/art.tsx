import { cn } from "@/lib/utils";

// Little drawings used all over the bake. Colours come from the skin, so each flavour gets its own set.

export function Cherry({ className, empty, style }: { className?: string; empty?: boolean; style?: React.CSSProperties }) {
  if (empty) return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("inline-block size-5 flex-none", className)} fill="none" stroke="var(--line-hot)" strokeLinecap="round">
      <path d="M11.4 9.4C12.3 4.8 15.4 2.4 20 2.2" strokeWidth="1.8" />
      <circle cx="11" cy="15" r="6.6" strokeWidth="1.8" strokeDasharray="3 2.6" />
    </svg>
  );
  return (
    <svg viewBox="0 0 24 24" aria-hidden style={style} className={cn("inline-block size-5 flex-none", className)}>
      <path d="M11.4 9.4C12.3 4.8 15.4 2.4 20 2.2" stroke="#5b9240" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M15.6 3.8c2.1-1.6 4.8-.7 4.8-.7s-1.5 2.7-4.5 1.9z" fill="#72b053" />
      <circle cx="11" cy="15" r="7.4" fill="var(--cherry)" />
      <path d="M5.6 17.5a6.6 6.6 0 0 0 10.6 1.6" stroke="#000" strokeOpacity=".18" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <ellipse cx="8.4" cy="12.2" rx="2" ry="1.5" fill="#fff" opacity=".75" transform="rotate(-35 8.4 12.2)" />
    </svg>
  );
}

/** A whole cupcake: pleated liner, sponge top, piped swirl, cherry and sprinkles. */
export function Cupcake({
  size = 96, frost = "var(--frost)", liner = "var(--liner)", pleat = "var(--liner-2)", cherry = true, sprinkles = true, className,
}: { size?: number; frost?: string; liner?: string; pleat?: string; cherry?: boolean; sprinkles?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 100 112" width={size} height={size * 1.12} aria-hidden className={cn("flex-none", className)}>
      <ellipse cx="50" cy="106" rx="30" ry="4" fill="#000" opacity=".18" />
      <path d="M17 64h66l-8 41H25z" fill={liner} />
      <g stroke={pleat} strokeWidth="3.4" strokeLinecap="round">
        {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${23 + i * 11} 68L${29 + i * 8.6} 102`} />)}
      </g>
      <path d="M13 66c10-14 64-14 74 0 1 3-2 5-6 5H19c-4 0-7-2-6-5z" fill="var(--crust)" />
      <path d="M14 61C5 51 16 40 29 43c-6-12 8-20 18-15-1-16 19-19 22-4 13-2 19 12 8 20 14-1 17 15 6 19-20 8-48 8-69-2z" fill={frost} />
      <path d="M29 43c11 9 33 9 48-1M47 28c5 7 14 7 22-4" stroke="#000" strokeOpacity=".16" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M21 52c4-4 10-5 15-4M42 33c2-4 8-6 12-5" stroke="#fff" strokeOpacity=".7" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      {sprinkles && (
        <g strokeWidth="3.2" strokeLinecap="round">
          <path d="M31 56l5-2" stroke="#4fc7a2" />
          <path d="M52 49l1 5" stroke="#f2b93b" />
          <path d="M68 55l5 2" stroke="#52b4ec" />
          <path d="M60 38l4-3" stroke="#9d83f0" />
          <path d="M42 60l5 1" stroke="#fff" />
        </g>
      )}
      {cherry && (
        <g>
          <path d="M57 14c2-7 8-10 14-9" stroke="#5b9240" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <circle cx="55" cy="19" r="9" fill="var(--cherry)" />
          <ellipse cx="52" cy="16" rx="2.6" ry="2" fill="#fff" opacity=".7" transform="rotate(-35 52 16)" />
        </g>
      )}
    </svg>
  );
}

/** A glass dome over a cake stand: for things that aren't out yet, or aren't here. */
export function Cloche({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <div aria-hidden className={cn("relative mx-auto h-[150px] w-[180px]", className)}>
      <div className="absolute inset-x-[18px] bottom-[26px] flex h-[104px] items-end justify-center">{children}</div>
      <svg viewBox="0 0 180 150" className="absolute inset-0 size-full">
        <path d="M24 122c0-62 26-100 66-100s66 38 66 100z" fill="#fff" fillOpacity=".06" stroke="#fff" strokeOpacity=".55" strokeWidth="2.5" />
        <path d="M40 106c0-40 16-68 38-74" stroke="#fff" strokeOpacity=".7" strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <circle cx="90" cy="17" r="8" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" />
        <path d="M10 124h160c0 8-10 10-18 10H28c-8 0-18-2-18-10z" fill="var(--plate)" stroke="var(--plate-rim)" strokeWidth="2.5" />
        <path d="M72 134h36l8 12H64z" fill="var(--plate)" stroke="var(--plate-rim)" strokeWidth="2.5" />
      </svg>
    </div>
  );
}
