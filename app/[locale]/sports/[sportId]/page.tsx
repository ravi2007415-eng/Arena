import { Suspense } from "react";
import { SportDetailClient } from "@/components/arena/SportDetailClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

async function SportDetailLoader({
  params,
}: {
  params: Promise<{ sportId: string }>;
}) {
  const { sportId } = await params;
  return <SportDetailClient sportId={sportId} />;
}

export default function LocaleSportDetailPage({
  params,
}: {
  params: Promise<{ sportId: string }>;
}) {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <SportDetailLoader params={params} />
    </Suspense>
  );
}
