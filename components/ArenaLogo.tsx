import Image from "next/image";

export function ArenaLogo() {
  return (
    <span className="inline-flex items-center gap-2">
      <Image
        src="/icons/arena-logo-96.png"
        alt=""
        aria-hidden="true"
        width={96}
        height={96}
        sizes="32px"
        className="h-8 w-8 rounded-[7px] object-cover"
      />
      <span className="text-lg font-bold text-[var(--foreground)]">Arena</span>
    </span>
  );
}
