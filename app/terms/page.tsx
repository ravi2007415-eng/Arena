import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="px-3 pb-6 pt-3 sm:px-4">
      <div className="space-y-3 rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <h1 className="text-xl font-bold text-[var(--foreground)]">
          Terms of Use &amp; Community Guidelines
        </h1>
        <p className="text-xs text-[var(--muted)]">
          Last updated: December 14, 2026
        </p>

        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[var(--foreground)]">
          <li>
            <strong>Acceptance Required:</strong> Organizers must accept these Terms before creating an account or posting any tournament notice.
          </li>
          <li>
            <strong>Prohibited Content:</strong> Fake tournaments, misleading entry fees or prizes, impersonation, spam, duplicate notices, hate speech, harassment, sexually explicit material, or illegal promotions are strictly prohibited.
          </li>
          <li>
            <strong>Pre-Approval Moderation:</strong> All new or edited tournament notices remain hidden in <em>Pending</em> status until reviewed and approved by an Arena administrator.
          </li>
          <li>
            <strong>Reporting, Blocking &amp; Enforcement:</strong> Athletes can report or block any post or organizer inside the app at any time. Arena moderators review reports and remove violating content or suspend offending organizer accounts.
          </li>
          <li>
            <strong>Event Responsibility:</strong> Organizers are responsible for accurate match timings, rules, and venues. Athletes should confirm final details with the organizer before travelling.
          </li>
        </ul>

        <div className="border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
          See also our{" "}
          <Link href="/privacy" className="underline">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/delete-account" className="underline">
            Account Deletion page
          </Link>
          .
        </div>
      </div>
    </div>
  );
}
