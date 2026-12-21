import Image from "next/image";

export function ArenaLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <Image
      src="/icons/arena-logo-96.png"
      alt=""
      aria-hidden="true"
      width={96}
      height={96}
      sizes="40px"
      className={`${className} rounded-[7px] object-cover`}
    />
  );
}
