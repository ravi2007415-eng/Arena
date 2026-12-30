import { Clapperboard } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FeedPost } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { SportGlyph } from "./SportGraphics";

function Cover({ post }: { post: FeedPost }) {
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "300px" });
    observer.observe(video.current!);
    return () => observer.disconnect();
  }, []);
  return <video ref={video} src={near ? `${post.mediaUrl}#t=${post.coverTime || 0.1}` : undefined}
    muted playsInline preload="metadata" aria-hidden className="size-full object-cover" />;
}

export function PostThumbnail({ post }: { post: FeedPost }) {
  const { locale, t } = useArena();
  const title = pickLocalized(post.title, locale);
  if (post.mediaKind === "video") return (
    <>
      <Cover post={post} />
      <Clapperboard className="absolute top-2 right-2 size-5 text-white drop-shadow-md" />
      <span className="sr-only">{t("navigation.reels")}: {title}</span>
    </>
  );
  // eslint-disable-next-line @next/next/no-img-element
  if (post.mediaUrl) return <img src={post.mediaUrl} alt={post.alt ? `${title} — ${post.alt}` : title} className="size-full object-cover" loading="lazy" />;
  return (
    <span className="flex size-full flex-col items-center justify-center gap-2 bg-cover bg-center p-2 text-center text-white"
      style={{ backgroundImage: "linear-gradient(#06103e77, #050919ed), url(/sports/stadium.webp)" }}>
      <SportGlyph sport={post.sport} className="size-6" />
      <span className="line-clamp-3 text-xs font-bold sm:text-base">{title}</span>
    </span>
  );
}
