import { cn } from "@/lib/utils";

/** A panel's title in the bakery's letters, with a handwritten note under it. */
export function PanelHead({ title, note, className, as: H = "h2" }: { title: React.ReactNode; note?: React.ReactNode; className?: string; as?: "h2" | "h3" }) {
  return (
    <div className={cn("mb-3", className)}>
      <H className="font-display text-[25px] leading-none">{title}</H>
      {note && <p className="mt-1 font-hand text-[18px] leading-tight text-plum-muted">{note}</p>}
    </div>
  );
}
