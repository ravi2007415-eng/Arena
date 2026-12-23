import { Suspense } from "react";
import { SettingsClient } from "@/components/arena/SettingsClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleSettingsPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <SettingsClient />
    </Suspense>
  );
}
