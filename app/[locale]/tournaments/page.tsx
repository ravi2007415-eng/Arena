import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";
import { TournamentsIndexClient } from "@/components/arena/TournamentsClient";

export default function LocaleTournamentsPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <TournamentsIndexClient />
    </Suspense>
  );
}
