/** A row of icing dots piped round the inside edge of its parent (which needs `position: relative`). */
export function PipedFrame({ inset = 5, radius = 28, dot = 7, gap = 13, color = "var(--frost-hot)" }: { inset?: number; radius?: number; dot?: number; gap?: number; color?: string }) {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
      <rect x={inset} y={inset} rx={radius} fill="none" stroke={color} strokeWidth={dot} strokeLinecap="round" strokeDasharray={`0.1 ${gap}`}
        style={{ width: `calc(100% - ${inset * 2}px)`, height: `calc(100% - ${inset * 2}px)` }} />
    </svg>
  );
}
