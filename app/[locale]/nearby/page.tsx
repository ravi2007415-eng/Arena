import { Suspense } from "react";
import { NearbyClient } from "@/components/arena/NearbyClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleNearbyPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <NearbyClient />
    </Suspense>
  );
}
