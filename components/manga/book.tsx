import { Poster } from "@/components/poster";

// A title page: the book set down on the counter beside its card, with the things you can do with it laid out underneath.
export function Book({ cover, title, line, byline, tags = [], description, note, children }: {
  cover: string | null; title: string; line: string; byline?: string; tags?: string[]; description?: string; note?: string; children?: React.ReactNode;
}) {
  return (
    <section aria-label={`About ${title}`} className="flex flex-col gap-6">
      <div className="grid items-center gap-6 pt-2 md:grid-cols-[250px_minmax(0,1fr)] md:gap-8">
        <div className="book-cover relative mx-auto w-[180px] -rotate-2 md:w-full">
          <Poster src={cover} label={title} className="aspect-[2/3] w-full rounded-l-[6px] rounded-r-[14px]" />
          <span aria-hidden className="book-spine" />
        </div>
        <div className="paper flex min-w-0 flex-col gap-3 rounded-[22px] p-5 shadow-lift sm:p-7">
          <p className="font-hand text-[21px] leading-none text-[#a81f53]">{line}</p>
          <h1 className="text-balance font-display text-[clamp(30px,4.4vw,52px)] leading-[1.02]">{title}</h1>
          {byline && <p className="text-[14px] font-bold text-[var(--ink-2)]">{byline}</p>}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => <span key={t} className="rounded-md border-1.5 border-[rgb(75_34_53/.3)] px-2.5 py-1 text-[12.5px] font-extrabold">{t}</span>)}
            </div>
          )}
          {description && <p className="line-clamp-6 max-w-[80ch] whitespace-pre-line text-pretty text-[14.5px] leading-relaxed text-[var(--ink-2)]">{description}</p>}
          {note && <p className="font-hand text-[19px] leading-none text-[var(--ink-2)]">{note}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start md:pl-[282px]">{children}</div>}
    </section>
  );
}
