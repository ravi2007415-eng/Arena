export function ArenaLogo() {
  return (
    <span className="inline-flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/arena-logo.jpg"
        alt="Arena logo"
        className="h-8 w-8 rounded-[7px] border border-black/10 object-cover dark:border-white/15"
      />
      <span className="text-lg font-bold text-[var(--foreground)]">Arena</span>
    </span>
  );
}
