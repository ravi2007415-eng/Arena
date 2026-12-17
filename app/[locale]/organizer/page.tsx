import { Suspense } from "react";
import { OrganizerClient } from "@/components/arena/OrganizerClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleOrganizerPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <OrganizerClient />
    </Suspense>
  );
}
