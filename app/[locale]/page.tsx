import { Suspense } from "react";
import { SocialHomepageClient } from "@/components/arena/SocialHomepageClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export default function LocaleSocialHomepage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <SocialHomepageClient />
    </Suspense>
  );
}
