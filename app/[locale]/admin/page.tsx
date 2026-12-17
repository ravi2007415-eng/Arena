import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminClient } from "@/components/arena/AdminClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";

export const metadata: Metadata = {
  title: "Admin Desk | Arena",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LocaleAdminPage() {
  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <AdminClient />
    </Suspense>
  );
}
