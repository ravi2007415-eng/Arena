import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="px-3 pb-6 pt-3 sm:px-4">
      <div className="space-y-3 rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <h1 className="text-xl font-bold text-[var(--foreground)]">
          Privacy Policy
        </h1>
        <p className="text-xs text-[var(--muted)]">
          Last updated: December 14, 2026
        </p>

        <div className="space-y-3 text-sm leading-relaxed text-[var(--foreground)]">
          <section className="space-y-1">
            <h2 className="text-base font-bold">1. Data We Collect</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-[var(--muted)]">
              <li>
                <strong>Athletes (Browsing):</strong> No account is required. Saved tournaments, hidden posts, and blocked organizers stay only on your device in local browser storage.
              </li>
              <li>
                <strong>Optional Location:</strong> If you tap <em>Near Me</em> and allow browser/device permission, coordinates are used only on your device to sort nearby Tamil Nadu districts and are not stored on our servers.
              </li>
              <li>
                <strong>Organizers:</strong> When creating an account and posting notices, we collect your name, email address, contact phone number, and tournament details/posters you upload so athletes can contact you.
              </li>
              <li>
                <strong>Safety Reports:</strong> When you report a post or organizer, we store the report reason and notes for admin moderation.
              </li>
            </ul>
          </section>

          <section className="space-y-1">
            <h2 className="text-base font-bold">2. How Data Is Used &amp; Shared</h2>
            <p className="text-[var(--muted)]">
              Tournament notices and organizer contact numbers are shown publicly so athletes can register. Arena does not sell your personal data or use third-party advertising trackers. All connections use HTTPS encryption in transit.
            </p>
          </section>

          <section className="space-y-1">
            <h2 className="text-base font-bold">3. Account &amp; Data Deletion</h2>
            <p className="text-[var(--muted)]">
              Organizers can delete their account, profile, and posted tournaments directly inside the app under <strong>Profile → Delete Account</strong> or anytime on the web at{" "}
              <Link href="/delete-account" className="text-[#C8102E] underline">
                /delete-account
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
