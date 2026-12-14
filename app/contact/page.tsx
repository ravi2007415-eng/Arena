export default function ContactPage() {
  return (
    <div className="px-3 pb-6 pt-3 sm:px-4">
      <div className="space-y-3 rounded border border-[var(--border)] bg-[var(--surface)] p-4">
        <h1 className="text-xl font-bold text-[var(--foreground)]">Contact</h1>
        <p className="text-sm leading-relaxed text-[var(--foreground)]">
          Questions about posting a tournament, verifying a club, or correcting tournament details?
        </p>
        <div className="space-y-1.5 rounded border border-[var(--border)] bg-[var(--background)] p-3.5 text-sm">
          <p className="font-bold text-[var(--foreground)]">
            Arena Tamil Nadu Desk
          </p>
          <p className="text-[var(--muted)]">
            Official support email will be added before public deployment in Phase 6.
          </p>
          <p className="text-[var(--muted)]">
            To flag an inaccurate poster, tap Report on that tournament page.
          </p>
        </div>
      </div>
    </div>
  );
}
