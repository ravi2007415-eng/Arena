import { Suspense } from "react";
import { DashboardClient } from "@/components/arena/DashboardClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleDashboardRoutePage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <DashboardClient />
    </Suspense>
  );
}
