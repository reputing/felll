import { ExternalLink, Play } from "lucide-react";
import { Cloche, Cupcake } from "@/components/bake/art";
import { LiveDrip } from "@/components/bake/live-drip";
import { Countdown, LocalTime } from "@/components/countdown";
import { TrailerButton } from "@/components/trailer";
import { RequestButton } from "@/components/watch/bits";
import { FollowShow } from "@/components/anime/follow-show";
import { Button } from "@/components/ui/button";

// What the screen shows when there's nothing to play. Either it isn't out yet (say when it is), or we don't have a video for
// it (say so, offer to ask for one, and point to official places that might carry it).

const SERVICES: [string, (q: string) => string][] = [
  ["Crunchyroll", (q) => `https://www.crunchyroll.com/search?q=${q}`],
  ["Netflix", (q) => `https://www.netflix.com/search?q=${q}`],
  ["HIDIVE", (q) => `https://www.hidive.com/search?q=${q}`],
  ["Prime Video", (q) => `https://www.primevideo.com/search?phrase=${q}`],
  ["JustWatch", (q) => `https://www.justwatch.com/us/search?q=${q}`],
];

interface Props {
  malId: number; title: string; image: string | null; ep: number; film: boolean; trailer: string | null;
  /** not aired yet; `dropsAt` when we know the time, else `expected` as words */
  unaired: boolean; dropsAt: number | null; expected: string | null;
  follow: boolean | null; request: { votes: number; voted: boolean };
  streaming: { name: string; url: string }[];
}

const places = (title: string, streaming: { name: string; url: string }[] = []) => {
  const q = encodeURIComponent(title);
  // the show's own links first, then a search on anyone it doesn't already name
  return [
    ...streaming,
    ...SERVICES.filter(([name]) => !streaming.some((s) => s.name.toLowerCase() === name.toLowerCase())).map(([name, url]) => ({ name, url: url(q) })),
  ].slice(0, 6);
};

function Dark({ seed, children }: { seed: number; children: React.ReactNode }) {
  return (
    <div className="@container relative overflow-hidden rounded-[26px] bg-[radial-gradient(120%_100%_at_50%_0%,#3a1f2b_0%,#22111a_60%,#190c13_100%)] text-night-text">
      <LiveDrip seed={seed} color="var(--frost-hot)" base={10} min={6} max={30} every={46} className="absolute inset-x-0 top-0" />
      <div className="relative flex flex-col items-center justify-center gap-3 px-4 pb-6 pt-12 text-center sm:min-h-[min(56.25cqw,620px)] sm:px-8">{children}</div>
    </div>
  );
}

function Crumbs() {
  return (
    <svg viewBox="0 0 100 40" width="110" aria-hidden>
      {/* just crumbs and a smear of icing where it should be */}
      <path d="M18 30c10-6 22 2 34-3s24-1 30 3c-8 4-54 6-64 0z" fill="var(--frost)" opacity=".8" />
      <path d="M22 28l6-5 5 3-4 4zM60 24l7-3 3 5-6 3zM44 33l4-4 4 3-3 3zM76 31l4-3 3 3-3 2zM12 34l3-2 3 2-3 2z" fill="#e3ab63" />
    </svg>
  );
}

function LookOn({ items }: { items: { name: string; url: string }[] }) {
  return (
    <div className="mt-2 flex max-w-[560px] flex-wrap items-center justify-center gap-2">
      <span className="w-full font-hand text-[19px] leading-none text-night-muted sm:w-auto">look on</span>
      {items.map((s) => (
        <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" className="flex min-h-10 items-center gap-1.5 rounded-full border-1.5 border-night-edge px-3.5 text-[13px] font-extrabold transition hover:border-frost hover:text-frost">
          {s.name}<ExternalLink aria-hidden className="size-3 opacity-60" />
        </a>
      ))}
    </div>
  );
}

const TrailerLink = ({ id, title }: { id: string; title: string }) => (
  <TrailerButton id={id} title={title}>
    <Button size="lg" variant="night" className="rounded-full"><Play className="size-4" />Trailer</Button>
  </TrailerButton>
);

export function NoVideo({ malId, title, image, ep, film, trailer, unaired, dropsAt, expected, follow, request, streaming }: Props) {
  const trailerButton = trailer && <TrailerLink id={trailer} title={title} />;

  return (
    <Dark seed={(malId % 97) + 3}>
      <Cloche>{unaired ? <Cupcake size={76} frost="#ffd36e" cherry={false} /> : <Crumbs />}</Cloche>
      {unaired ? (
        <>
          <h1 className="font-display text-[clamp(26px,3.4vw,38px)] leading-[1.05]">{film ? "this film isn't out yet" : ep === 1 ? "it isn't out yet" : `episode ${ep} isn't out yet`}</h1>
          {dropsAt ? (
            <>
              <p className="font-hand text-[21px] leading-tight text-night-muted">it comes out of the oven in</p>
              <Countdown at={dropsAt} className="font-mono text-[clamp(28px,4vw,40px)] font-medium tabular-nums text-frost" />
              <p className="text-[13.5px] font-bold text-night-muted"><LocalTime at={dropsAt} opts={{ weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }} /></p>
            </>
          ) : (
            <p className="max-w-[40ch] font-hand text-[21px] leading-tight text-night-muted">{expected ? `expected ${expected}` : "there's no date for it yet"}</p>
          )}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            {follow !== null && <FollowShow malId={malId} initial={follow} label={["Tell me when", "We'll tell you"]} />}
            {trailerButton}
          </div>
        </>
      ) : (
        <>
          <h1 className="font-display text-[clamp(26px,3.4vw,38px)] leading-[1.05]">{film ? "we don't have this film yet" : `we don't have episode ${ep} yet`}</h1>
          <p className="max-w-[46ch] text-[14.5px] font-semibold leading-relaxed text-night-muted">
            No one has added a video for it to cupcake. You can ask for it, or look for it on an official service.
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <RequestButton malId={malId} title={title} image={image} votes={request.votes} voted={request.voted} />
            {trailerButton}
          </div>
          <LookOn items={places(title, streaming)} />
        </>
      )}
    </Dark>
  );
}

/** The films and series screen with nothing on it: say so plainly, and point to official places. */
export function NoReel({ title, trailer, what }: { title: string; trailer: string | null | undefined; what: string }) {
  return (
    <Dark seed={(title.length % 89) + 3}>
      <Cloche><Crumbs /></Cloche>
      <h2 className="font-display text-[clamp(26px,3.4vw,38px)] leading-[1.05]">we can&apos;t play {what} yet</h2>
      <p className="max-w-[46ch] text-[14.5px] font-semibold leading-relaxed text-night-muted">There&apos;s no video for it here. Try again later, or look for it on an official service.</p>
      {trailer && <div className="mt-1"><TrailerLink id={trailer} title={title} /></div>}
      <LookOn items={places(title)} />
    </Dark>
  );
}
