import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";
import { TeamDetailClient } from "@/components/arena/TeamsClient";

async function TeamDetailLoader({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  return <TeamDetailClient teamId={teamId} />;
}

export default function LocaleTeamDetailPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <TeamDetailLoader params={params} />
    </Suspense>
  );
}
