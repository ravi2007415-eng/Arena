import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth-session";
import { canAccessAdmin, canAccessOrganizer } from "@/lib/rbac";

export const instant = false;

export default async function LocaleCreatePostPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await getSessionUser();
  if (!session) redirect(`/${locale}/login?next=/${locale}/post`);

  const canPublish = canAccessOrganizer(session.role) || canAccessAdmin(session.role);
  const isTamil = locale === "ta";

  return (
    <section className="px-4 py-8 sm:px-0" aria-labelledby="create-post-title">
      <h1 id="create-post-title" className="text-xl font-semibold">
        {isTamil ? "போட்டி அறிவிப்பைப் பதிவிடு" : "Create a match notice"}
      </h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {canPublish
          ? isTamil
            ? "போட்டி அறிவிப்பு வெளியீடு அடுத்த அங்கீகரிக்கப்பட்ட கட்டத்தில் கிடைக்கும்."
            : "Match notice publishing will be available in its approved development phase."
          : isTamil
            ? "போட்டி அறிவிப்புகளைப் பதிவிட அமைப்பாளர் கணக்கு தேவை."
            : "An organizer account is required to publish match notices."}
      </p>
      {!canPublish && (
        <Link href={`/${locale}/profile`} className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
          {isTamil ? "சுயவிவரத்திற்குச் செல்" : "Go to profile"}
        </Link>
      )}
    </section>
  );
}
