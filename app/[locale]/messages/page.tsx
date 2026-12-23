import { Suspense } from "react";
import { MessagesClient } from "@/components/arena/MessagesClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleMessagesPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <MessagesClient />
    </Suspense>
  );
}
