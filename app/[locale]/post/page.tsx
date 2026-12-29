import Link from "next/link";
import { redirect } from "next/navigation";
import { CreatePostClient } from "@/components/arena/CreatePostClient";
import { getSessionUser, type SessionPayload } from "@/lib/auth-session";
import { canAccessAdmin, canAccessOrganizer } from "@/lib/rbac";

export const instant = false;

export default async function LocaleCreatePostPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const { locale } = await params;
  const mediaPost = (await searchParams).type === "reel";
  let session: SessionPayload | null;
  try {
    session = await getSessionUser();
  } catch {
    return (
      <section className="px-4 py-8 sm:px-0" role="status">
        <h1 className="text-xl font-semibold">{locale === "ta" ? "Arena தற்காலிகமாக கிடைக்கவில்லை" : "Arena is temporarily unavailable"}</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {locale === "ta" ? "கணக்கு சேமிப்பகத்தை இணைக்க முடியவில்லை. பின்னர் முயற்சிக்கவும்." : "Account storage could not be reached. Please try again later."}
        </p>
      </section>
    );
  }
  if (!session) redirect(`/${locale}/login?next=${encodeURIComponent(`/${locale}/post${mediaPost ? "?type=reel" : ""}`)}`);

  const canPublish = canAccessOrganizer(session.role) || canAccessAdmin(session.role);
  const isTamil = locale === "ta";

  if (canPublish) {
    return <CreatePostClient initialMedia={mediaPost} />;
  }

  return (
    <section className="px-4 py-8 sm:px-0" aria-labelledby="create-post-title">
      <h1 id="create-post-title" className="text-xl font-semibold">
        {isTamil ? "போட்டி அறிவிப்பைப் பதிவிடு" : "Create a match notice"}
      </h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {canPublish
          ? isTamil
            ? "அமைப்பாளர் பதிவிடுதல் இன்னும் தொடங்கவில்லை. இணைய பீட்டாவிற்கான சமர்ப்பிப்பு மற்றும் மதிப்பாய்வு செயல்முறையைத் தயாரித்து வருகிறோம்."
            : "Organizer publishing is not open yet. We are preparing the submission and review workflow for the web beta."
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
