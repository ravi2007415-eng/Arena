import { Suspense } from "react";
import { CalendarClient } from "@/components/arena/CalendarClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleCalendarPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <CalendarClient />
    </Suspense>
  );
}
