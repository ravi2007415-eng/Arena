"use client";

import Link from "next/link";
import { Clapperboard, SquarePlus } from "lucide-react";
import { useArena } from "../ArenaProvider";
import { HomeFeedPostCard } from "./HomeFeedPostCard";
import { useFeed } from "./useFeed";

export function ReelsClient() {
  const { locale, t } = useArena();
  const { posts, loading, loadError, loadPosts, end } = useFeed("reels");
  const ta = locale === "ta";
  const create = ta ? "ரீல் உருவாக்கு" : "Create reel";
  return (
    <section className="flex h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] min-h-80 flex-col lg:h-dvh">
      <header className="flex min-h-12 items-center justify-between px-3">
        <h1 className="text-xl font-bold">{t("navigation.reels")}</h1>
        <Link href={`/${locale}/post?type=reel`} className="grid size-11 place-items-center" aria-label={create}><SquarePlus /></Link>
      </header>
        <div data-reels tabIndex={0} role="region" aria-label={t("navigation.reels")} hidden={!posts.length}
          className="no-scrollbar min-h-0 flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain"
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
            e.preventDefault();
            e.currentTarget.scrollBy({ top: e.currentTarget.clientHeight * (e.key === "ArrowDown" ? 1 : -1) });
          }}>
          {posts.map(post => <HomeFeedPostCard key={post.id} post={post} reel />)}
          {posts.length > 0 && loadError && <button className="arena-btn w-full snap-end" onClick={loadPosts}>{t("common.tryAgain")}</button>}
          <div ref={end}/>
        </div>
      {!posts.length && (
        <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4 px-5 text-center">
          <Clapperboard size={42} strokeWidth={1.4} />
          {loading ? t("social.loadingMatchNotices") : loadError ? (
            <>
              <p>{ta ? "ரீல்ஸை ஏற்ற முடியவில்லை." : "Couldn’t load reels."}</p>
              <button className="min-h-11 font-semibold text-link" onClick={loadPosts}>{t("common.tryAgain")}</button>
            </>
          ) : (
            <>
              <p>{ta ? "உங்கள் ஆட்டத்தின் முதல் வீடியோவைப் பகிருங்கள்." : "Share the first highlight from your game."}</p>
              <Link className="rounded-lg bg-action px-5 py-3 font-bold text-white" href={`/${locale}/post?type=reel`}>{create}</Link>
            </>
          )}
        </div>
      )}
    </section>
  );
}
