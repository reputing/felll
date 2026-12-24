import Link from "next/link";
import { Poster } from "@/components/poster";
import { Cherry } from "@/components/bake/art";
import { f, rng } from "@/components/bake/shapes";

// The top three, on cakes: first place on the tall one. Each poster stands on its cake like a cake topper.

export interface PodiumEntry { id: number; title: string; image: string | null; note: string }

const FLAVOURS = ["#ff8fb8", "#ffd36e", "#8fe0c0"];

/** A round sponge cake, frosted in `color`, `h` tall, drips running down its front, its place painted on. */
function Cake({ h, color, place, seed }: { h: number; color: string; place: number; seed: number }) {
  const r = rng(seed), W = 200, RX = 92, RY = 17, top = 22;
  const edge = (x: number) => top + RY * Math.sqrt(Math.max(0, 1 - ((x - 100) / RX) ** 2));
  const side = (y0: number, y1: number) => `M8 ${y0}a${RX} ${RY} 0 0 0 184 0V${y1}a${RX} ${RY} 0 0 1 -184 0z`;
  return (
    <svg viewBox={`0 0 ${W} ${top + h + RY + 12}`} className="block w-full" aria-hidden>
      <ellipse cx="100" cy={top + h + 4} rx={RX + 6} ry={RY + 4} fill="#000" opacity=".22" />
      <path d={side(top, top + h)} fill="#f2c27c" />
      <path d={side(top + h * 0.46, top + h * 0.58)} fill="#fff3df" />
      <path d={side(top + h * 0.78, top + h)} fill={color} />
      <path d={side(top, top + h)} fill="url(#cake-shade)" />
      {Array.from({ length: 13 }, (_, i) => {
        const x = f(14 + i * 14.3 + (r() - 0.5) * 5);
        return <path key={i} d={`M${x} ${f(edge(x) - 4)}v${f(6 + r() * Math.min(34, h * 0.4))}`} stroke={color} strokeWidth={f(9 + r() * 6)} strokeLinecap="round" />;
      })}
      <ellipse cx="100" cy={top} rx={RX} ry={RY} fill={color} />
      <ellipse cx="100" cy={top - 2} rx={RX - 16} ry={RY - 6} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeDasharray="0.1 11" strokeLinecap="round" />
      <text x="100" y={top + RY + h * 0.5 + (place === 1 ? 20 : 14)} textAnchor="middle" className="font-display" fontSize={place === 1 ? 62 : 46} fill="#fff6ea" stroke="#3a1b27" strokeWidth="7" paintOrder="stroke">{place}</text>
      <defs>
        <linearGradient id="cake-shade" x1="0" x2="1"><stop offset="0" stopColor="#000" stopOpacity=".2" /><stop offset=".35" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".24" /></linearGradient>
      </defs>
    </svg>
  );
}

export function Podium({ entries }: { entries: PodiumEntry[] }) {
  const order = [1, 0, 2].filter((i) => entries[i]); // second, first, third, left to right
  const heights = [132, 92, 66], widths = ["max-w-[230px]", "max-w-[200px]", "max-w-[200px]"];
  return (
    <ol aria-label="the top three" className="mx-auto flex w-full max-w-[760px] items-end justify-center gap-2 sm:gap-6">
      {order.map((i) => {
        const e = entries[i];
        return (
          <li key={e.id} value={i + 1} className={`flex min-w-0 flex-1 flex-col items-center ${widths[i]} ${i === 0 ? "order-2" : i === 1 ? "order-1" : "order-3"}`}>
            <Link href={`/anime/${e.id}`} className="group flex w-full flex-col items-center">
              <span className="topper relative block w-[68%] transition duration-300 group-hover:-translate-y-2 group-hover:rotate-0" style={{ rotate: `${[0, -3.5, 3][i]}deg` }}>
                {i === 0 && <Cherry className="absolute -right-4 -top-5 z-10 size-10 rotate-12 drop-shadow-[0_4px_4px_rgb(0_0_0/.35)]" />}
                <span className="block rounded-[14px] bg-[#fff6ea] p-[5px] shadow-[0_14px_22px_-10px_rgb(30_0_14/.85)]">
                  <Poster src={e.image} label={e.title} className="aspect-[2/3] w-full rounded-[10px]" />
                </span>
              </span>
              <span aria-hidden className="h-4 w-1.5 bg-[#c99a62]" />
              <span className="-mt-2 block w-full"><Cake h={heights[i]} color={FLAVOURS[i]} place={i + 1} seed={e.id} /></span>
              <span className="mt-1 line-clamp-2 text-center text-[14.5px] font-extrabold leading-snug group-hover:text-frost-text">{e.title}</span>
              <span className="text-center font-hand text-[17px] leading-tight text-plum-muted">{e.note}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
