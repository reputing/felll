import { cn } from "@/lib/utils";

/** Numbers printed like a till receipt: torn off the roll, dotted leaders, a thank-you at the bottom. */
export function Receipt({ title, note, lines, footer = "thank you, come again!", label, className }: {
  title: React.ReactNode; note?: React.ReactNode; lines: [string, React.ReactNode][]; footer?: React.ReactNode; label: string; className?: string;
}) {
  return (
    <section aria-label={label} className={cn("paper paper-torn mx-auto w-full max-w-[340px] -rotate-[.8deg] rounded-t-lg px-6 pb-8 pt-5 shadow-lift", className)}>
      <p className="text-center font-display text-[24px] leading-none">{title}</p>
      {note && <p className="mt-1 text-center font-hand text-[19px] leading-none text-[var(--ink-2)]">{note}</p>}
      <span className="perforation my-3.5 block" />
      <dl className="flex flex-col gap-2">
        {lines.map(([k, v]) => (
          <div key={k} className="flex items-baseline gap-2 font-mono text-[13.5px]">
            <dt className="flex-none">{k}</dt>
            <span aria-hidden className="min-w-3 flex-1 -translate-y-[3px] border-b-2 border-dotted border-current opacity-30" />
            <dd className="flex-none text-[17px] font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <span className="perforation my-3.5 block" />
      <p className="text-center font-hand text-[20px] leading-none">{footer}</p>
    </section>
  );
}
