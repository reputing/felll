// Shown instantly on navigation while the server renders the next page: a swirl of frosting is piped in front of you, a cherry
// drops on top, and it starts again. It only fades in after a beat (see .pipe-load), so a fast load never flashes it. All CSS,
// and reduced motion shows the finished cupcake, still.

/** A piped swirl: a spiral that tightens as it climbs. */
function swirl(cx: number, base: number, turns = 3.4, rx = 46, rise = 46) {
  let d = "";
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = Math.PI * 0.9 + t * turns * Math.PI * 2;
    const r = rx * (1 - t * 0.86);
    const x = cx + Math.cos(a) * r, y = base - t * rise + Math.sin(a) * r * 0.34;
    d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}
const PATH = swirl(80, 92);

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-5" aria-busy="true">
      <div className="pipe-load" role="status" aria-label="Loading cupcake">
        <svg width="190" height="200" viewBox="0 0 160 170" aria-hidden="true">
          <path d="M34 98h92l-11 52H45z" fill="var(--liner)" />
          <g stroke="var(--liner-2)" strokeWidth="4.5" strokeLinecap="round">
            {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${43 + i * 15} 103L${50 + i * 12} 146`} />)}
          </g>
          <ellipse cx="80" cy="98" rx="47" ry="8" fill="var(--crust)" />
          <path className="swirl" d={PATH} pathLength={620} fill="none" stroke="var(--frost)" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
          <path className="swirl swirl-2" d={PATH} pathLength={620} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" transform="translate(-2 -5)" />
          <g className="cherry">
            <path d="M84 30c2-9 10-13 18-12" stroke="#5b9240" strokeWidth="3" fill="none" strokeLinecap="round" />
            <circle cx="81" cy="38" r="12" fill="var(--cherry)" />
            <ellipse cx="77" cy="34" rx="3.4" ry="2.6" fill="#fff" opacity=".7" />
          </g>
        </svg>
        <p className="font-display text-[34px] leading-none text-frost-text" aria-hidden="true">cupcake<span className="text-[22px] text-plum-faint">.gg</span></p>
        <p className="say text-[14px] font-extrabold text-plum-muted" aria-hidden="true">
          <span>piping the frosting</span>
          <span>warming up the oven</span>
          <span>adding the sprinkles</span>
        </p>
        <p className="slow text-[13.5px] font-bold text-plum-faint">the kitchen’s running a little behind. still baking ♡</p>
      </div>
    </div>
  );
}
