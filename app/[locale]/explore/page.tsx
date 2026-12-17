import { Suspense } from "react";
import { ExploreClient } from "@/components/arena/ExploreClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleExplorePage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <ExploreClient />
    </Suspense>
  );
}
