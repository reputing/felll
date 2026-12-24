export function PageHead({ eyebrow, title, sub, children }: { eyebrow?: string; title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 px-1 pt-3">
      <div className="min-w-0">
        <h1 className="font-display text-[clamp(38px,5.4vw,66px)] leading-[.95] text-frost-text">{title}</h1>
        <div aria-hidden className="piped-rule mt-2 w-[150px]" />
        {eyebrow && <p className="mt-2 font-hand text-[21px] leading-none text-frost-text">{eyebrow}</p>}
        {sub && <p className="mt-1 max-w-[62ch] font-semibold text-plum-muted">{sub}</p>}
      </div>
      {children}
    </div>
  );
}
