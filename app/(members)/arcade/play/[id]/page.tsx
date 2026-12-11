import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { gameById } from "@/lib/games/proxied";
import { FrameClient } from "@/components/games/frame-client";

export const metadata = { title: "arcade", robots: { index: false, follow: false } };

export default async function PlayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireMember(`/arcade/play/${id}`);
  const g = gameById(id);
  if (!g) notFound();
  return <FrameClient id={g.id} src={`/api/arcade/p/${g.id}${g.entry}`} name={g.name} controls={g.controls} license={g.license} source={g.source} />;
}
