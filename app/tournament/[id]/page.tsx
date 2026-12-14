import { notFound } from "next/navigation";
import { TournamentDetailClient } from "@/components/TournamentDetailClient";
import { SAMPLE_TOURNAMENTS } from "@/lib/sample-data";

export function generateStaticParams() {
  return SAMPLE_TOURNAMENTS.map((item) => ({
    id: item.id,
  }));
}

export default async function TournamentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tournament = SAMPLE_TOURNAMENTS.find((item) => item.id === id);

  if (!tournament) {
    notFound();
  }

  return <TournamentDetailClient tournament={tournament} />;
}
