import { notFound, redirect } from "next/navigation";
import { TOURNAMENTS_SEED } from "@/lib/arena-seed";
import { isUpcomingIST } from "@/lib/date-ist";
import { SAMPLE_TOURNAMENTS } from "@/lib/sample-data";

export const instant = false;

export default async function TournamentRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const inMain = TOURNAMENTS_SEED.find((t) => t.id === id);
  if (inMain) {
    redirect(`/en/tournaments/${encodeURIComponent(id)}`);
  }

  const inListings = SAMPLE_TOURNAMENTS.find((t) => t.id === id);
  if (!inListings || inListings.status !== "approved" || !isUpcomingIST(inListings.start_date)) {
    notFound();
  }

  redirect(`/en/fixtures`);
}
