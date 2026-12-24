/** A birthday candle stuck in the frosting, with a paper name card at its foot: how the show page tells you its numbers. */
export function Candle({ value, label, color, tall = 46, tilt = 0 }: { value: React.ReactNode; label: string; color: string; tall?: number; tilt?: number }) {
  return (
    <div className="flex w-full flex-col items-center md:w-auto" style={{ rotate: `${tilt}deg` }}>
      <span aria-hidden className="flame animate-flicker" style={{ animationDelay: `${(tall % 7) * -190}ms` }} />
      <span aria-hidden className="wick" />
      <span aria-hidden className="candle" style={{ ["--c" as string]: color, height: tall }} />
      <span className="paper relative -mt-1 w-full min-w-0 rounded-lg px-1.5 pb-1.5 pt-1 text-center shadow-[0_8px_14px_-6px_rgb(30_0_14/.7)] md:w-auto md:min-w-[74px] md:px-2.5">
        <span className="block font-display text-[19px] leading-[1.1] md:text-[21px]">{value}</span>
        <span className="block font-hand text-[14px] leading-none text-[var(--ink-2)] md:whitespace-nowrap md:text-[15px]">{label}</span>
      </span>
    </div>
  );
}
