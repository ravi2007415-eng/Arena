import { Suspense } from "react";
import { SavedClient } from "@/components/arena/SavedClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleSavedPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <SavedClient />
    </Suspense>
  );
}
