import { Suspense } from "react";
import { LiveMatchClient } from "@/components/arena/LiveMatchClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

async function SingleLiveLoader({
  params,
}: {
  params: Promise<{ fixtureId: string }>;
}) {
  const { fixtureId } = await params;
  return <LiveMatchClient singleFixtureId={fixtureId} />;
}

export default function LocaleSingleLivePage({
  params,
}: {
  params: Promise<{ fixtureId: string }>;
}) {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <SingleLiveLoader params={params} />
    </Suspense>
  );
}
