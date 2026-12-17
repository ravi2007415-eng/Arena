import { Suspense } from "react";
import { PlayersClient } from "@/components/arena/PlayersClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocalePlayersPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <PlayersClient />
    </Suspense>
  );
}
