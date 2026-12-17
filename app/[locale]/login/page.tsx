import { Suspense } from "react";
import { ProfileClient } from "@/components/arena/ProfileClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleLoginPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <ProfileClient />
    </Suspense>
  );
}
