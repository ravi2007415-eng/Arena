import { Suspense } from "react";
import { FixturesClient } from "@/components/arena/FixturesClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleFixturesPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <FixturesClient />
    </Suspense>
  );
}
