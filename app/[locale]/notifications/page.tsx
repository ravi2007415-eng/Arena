import { Suspense } from "react";
import { NotificationsClient } from "@/components/arena/NotificationsClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleNotificationsPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <NotificationsClient />
    </Suspense>
  );
}
