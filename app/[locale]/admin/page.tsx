import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminClient } from "@/components/arena/AdminClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";
import { getSessionUser } from "@/lib/auth-session";
import { canAccessAdmin } from "@/lib/rbac";

export const instant = false;

export default async function LocaleAdminPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isTamil = locale === "ta";

  let session;
  try {
    session = await getSessionUser();
  } catch {
    return (
      <section className="px-4 py-8 sm:px-0" role="status">
        <h1 className="text-xl font-semibold">
          {isTamil ? "Arena தற்காலிகமாக கிடைக்கவில்லை" : "Arena is temporarily unavailable"}
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {isTamil
            ? "கணக்கு சேமிப்பகத்தை இணைக்க முடியவில்லை. பின்னர் முயற்சிக்கவும்."
            : "Account storage could not be reached. Please try again later."}
        </p>
      </section>
    );
  }

  if (!session) redirect(`/${locale}/login?next=/${locale}/admin`);

  if (!canAccessAdmin(session.role)) {
    return (
      <section className="px-4 py-8 sm:px-0">
        <h1 className="text-xl font-semibold">
          {isTamil ? "அனுமதி இல்லை" : "Not authorized"}
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {isTamil
            ? "இந்தப் பகுதிக்கு நிர்வாகி கணக்கு தேவை."
            : "An administrator account is required for this page."}
        </p>
      </section>
    );
  }

  return (
    <Suspense fallback={<LoadingSkeleton count={3} />}>
      <AdminClient />
    </Suspense>
  );
}
