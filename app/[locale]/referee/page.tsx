import { Suspense } from "react";
import { RefereeClient } from "@/components/arena/RefereeClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleRefereePage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <RefereeClient />
    </Suspense>
  );
}
