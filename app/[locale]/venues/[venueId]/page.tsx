import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";
import { VenueDetailClient } from "@/components/arena/VenuesClient";

async function VenueDetailLoader({
  params,
}: {
  params: Promise<{ venueId: string }>;
}) {
  const { venueId } = await params;
  return <VenueDetailClient venueId={venueId} />;
}

export default function LocaleVenueDetailPage({
  params,
}: {
  params: Promise<{ venueId: string }>;
}) {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <VenueDetailLoader params={params} />
    </Suspense>
  );
}
