import { Suspense } from "react";
import { LiveMatchClient } from "@/components/arena/LiveMatchClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleLiveCenterPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <LiveMatchClient />
    </Suspense>
  );
}
