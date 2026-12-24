import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink, User } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { personPage } from "@/lib/people";
import { Bake } from "@/components/bake/card";
import { hashOf } from "@/components/bake/shapes";
import { ShelfHead } from "@/components/shelf";
import { EmptyPlate } from "@/components/bake/empty";

type Props = { params: Promise<{ name: string }> };

const LINK = "inline-flex h-11 items-center gap-1.5 rounded-full border-2 border-dashed border-[#c4173f]/60 px-4 text-[13px] font-extrabold text-[#a81f53] hover:border-solid hover:border-[#c4173f]";

export async function generateMetadata({ params }: Props) {
  return { title: decodeURIComponent((await params).name) };
}

// A cast or crew member: photo, bio, and every film and series they are credited in, each one a link to its page here.
// The titles link as /movies/t-<imdb> because the data does not say whether one is a film or a series; that page works
// it out and redirects.
export default async function PersonPage({ params }: Props) {
  const name = decodeURIComponent((await params).name).slice(0, 80);
  await requireMember(`/movies/person/${encodeURIComponent(name)}`);
  const p = await personPage(name);
  if (!p) notFound();
  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-3 pb-12 pt-4 sm:px-5">
      <nav aria-label="breadcrumb" className="flex items-center gap-2 px-1">
        <Link href="/movies" className="flex min-h-10 flex-none items-center gap-1 font-hand text-[20px] leading-none text-frost-text hover:underline"><ChevronLeft className="size-4" />the picture house</Link>
        <span aria-hidden className="text-plum-faint">/</span>
        <span className="truncate text-[13.5px] font-extrabold text-plum-muted">{p.name}</span>
      </nav>
      <div className="paper grid justify-items-center gap-6 rounded-[22px] p-5 shadow-lift sm:grid-cols-[200px_1fr] sm:justify-items-start sm:p-7">
        <span className="relative mt-2 block -rotate-2 self-start rounded-md bg-white p-2 pb-8 shadow-[0_14px_22px_-12px_rgb(30_0_14/.8)]">
          <span aria-hidden className="tape -top-3 left-1/2 w-[80px] -translate-x-1/2 -rotate-3" />
          <span className="relative grid aspect-[3/4] w-[170px] place-items-center overflow-hidden rounded-sm bg-[#f1dfe6]">
            {p.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo} alt={p.name} referrerPolicy="no-referrer" className="size-full object-cover" />
            ) : <User className="size-10 text-[var(--ink-2)]" />}
          </span>
        </span>
        <div className="min-w-0">
          <p className="font-hand text-[20px] leading-tight text-[#a81f53]">{p.description ?? p.known ?? "cast and crew"}</p>
          <h1 className="mt-1 font-display text-[clamp(32px,4.4vw,52px)] leading-[1.02]">{p.name}</h1>
          {p.bio && <p className="mt-3 max-w-[68ch] text-[14.5px] leading-relaxed text-[var(--ink-2)]">{p.bio}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {p.wikipedia && <a href={p.wikipedia} target="_blank" rel="noopener noreferrer" className={LINK}><ExternalLink className="size-3.5" />Wikipedia</a>}
            <a href={`https://www.imdb.com/name/${p.id}/`} target="_blank" rel="noopener noreferrer" className={LINK}><ExternalLink className="size-3.5" />IMDb</a>
          </div>
        </div>
      </div>
      {p.credits.length > 0 ? (
        <section className="flex flex-col gap-4" aria-label="Credits">
          <ShelfHead title="what they've been in" eyebrow={`${p.credits.length} titles`} />
          <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-x-3.5 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
            {p.credits.map((c) => (
              <Bake key={c.imdb} href={`/movies/t-${c.imdb}`} title={c.title} image={`https://images.metahub.space/poster/small/${c.imdb}/img`} seed={hashOf(c.imdb)} meta={c.year || undefined} />
            ))}
          </div>
        </section>
      ) : <EmptyPlate title={`no credits for ${p.name} yet`} />}
    </div>
  );
}
