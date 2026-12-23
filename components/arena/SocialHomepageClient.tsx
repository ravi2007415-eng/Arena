"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, CirclePlus, RefreshCw } from "lucide-react";
import type { FeedPost, SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { HomeFeedPostCard } from "./HomeFeedPostCard";
import { SportGlyph } from "./SportGraphics";
import { StoryBar } from "./StoryBar";

const PAGE_SIZE = 5;

export function SocialHomepageClient() {
  const { locale, t, districts, followedOrganizerIds } = useArena();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [feedTab, setFeedTab] = useState<"forYou" | "following">("forYou");
  const [sportFilter, setSportFilter] = useState<SportId | "all">("all");
  const [districtFilter, setDistrictFilter] = useState<string>("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const loadPosts = () => {
    setLoading(true);
    setLoadError(false);
    void fetch("/api/posts?type=matches", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load match notices");
        const payload = (await response.json()) as { data?: FeedPost[] };
        setPosts(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/posts?type=matches", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load match notices");
        const payload = (await response.json()) as { data?: FeedPost[] };
        if (!cancelled) setPosts(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(() => { if (!cancelled) setLoadError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const selectFeedTab = (tab: "forYou" | "following") => {
    setFeedTab(tab);
    setVisibleCount(PAGE_SIZE);
  };

  const selectSportFilter = (sport: SportId | "all") => {
    setSportFilter(sport);
    setVisibleCount(PAGE_SIZE);
  };

  const selectDistrictFilter = (districtId: string) => {
    setDistrictFilter(districtId);
    setVisibleCount(PAGE_SIZE);
  };

  const matchNotices = useMemo(() => {
    return posts
      .filter((post) => {
        if (post.type !== "match" || !post.approved || post.isDraft) return false;
        if (feedTab === "following") {
          if (!followedOrganizerIds.includes(post.authorId)) return false;
        }
        if (sportFilter !== "all" && post.sport !== sportFilter) return false;
        if (districtFilter !== "all" && post.districtId !== districtFilter) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [posts, feedTab, followedOrganizerIds, sportFilter, districtFilter]);

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || visibleCount >= matchNotices.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((count) => Math.min(count + PAGE_SIZE, matchNotices.length));
        }
      },
      { rootMargin: "320px 0px" }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [visibleCount, matchNotices.length]);

  const shownPosts: FeedPost[] = matchNotices.slice(0, visibleCount);

  return (
    <section aria-label={t("social.matchNoticeFeed")} className="mx-auto w-full min-w-0 max-w-[470px] pb-5">
      <div className="sticky top-16 z-20 border-b border-[var(--border)] bg-[var(--background)]">
        <div className="grid grid-cols-2">
          <button
            type="button"
            onClick={() => selectFeedTab("forYou")}
            aria-pressed={feedTab === "forYou"}
            className={`min-h-12 border-b-2 px-3 text-sm font-semibold transition-colors ${
              feedTab === "forYou"
                ? "border-[#1F5C42] text-[var(--foreground)]"
                : "border-transparent text-[var(--muted)]"
            }`}
          >
            {t("social.forYou")}
          </button>
          <button
            type="button"
            onClick={() => selectFeedTab("following")}
            aria-pressed={feedTab === "following"}
            className={`min-h-12 border-b-2 px-3 text-sm font-semibold transition-colors ${
              feedTab === "following"
                ? "border-[#1F5C42] text-[var(--foreground)]"
                : "border-transparent text-[var(--muted)]"
            }`}
          >
            {t("social.rankFollowing")}
          </button>
        </div>

        <div className="space-y-2.5 px-3 py-3">
          <div className="no-scrollbar flex gap-2 overflow-x-auto" aria-label={t("social.sportFilter")}>
            <button
              type="button"
              aria-pressed={sportFilter === "all"}
              onClick={() => selectSportFilter("all")}
              className={`min-h-10 shrink-0 rounded-full border px-3 text-xs font-semibold ${
                sportFilter === "all"
                  ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                  : "border-[var(--border)] text-[var(--foreground)]"
              }`}
            >
              {t("social.filterAll")}
            </button>
            {SPORT_IDS.map((sport) => (
              <button
                key={sport}
                type="button"
                aria-pressed={sportFilter === sport}
                onClick={() => selectSportFilter(sport)}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
                  sportFilter === sport
                    ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                    : "border-[var(--border)] text-[var(--foreground)]"
                }`}
              >
                <SportGlyph sport={sport} className="h-3.5 w-3.5" />
                {t(`sports.${sport}`)}
              </button>
            ))}
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto" aria-label={t("social.manualDistrict")}>
            <button
              type="button"
              aria-pressed={districtFilter === "all"}
              onClick={() => selectDistrictFilter("all")}
              className={`min-h-10 shrink-0 rounded-full border px-3 text-xs font-semibold ${
                districtFilter === "all"
                  ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
                  : "border-[var(--border)] text-[var(--foreground)]"
              }`}
            >
              {t("social.allTamilNadu")}
            </button>
            {districts.map((district) => (
              <button
                key={district.id}
                type="button"
                aria-pressed={districtFilter === district.id}
                onClick={() => selectDistrictFilter(district.id)}
                className={`min-h-10 shrink-0 rounded-full border px-3 text-xs font-semibold ${
                  districtFilter === district.id
                    ? "border-[#C8102E] bg-[#C8102E] text-[#F4F1EA]"
                    : "border-[var(--border)] text-[var(--foreground)]"
                }`}
              >
                {pickLocalized(district.name, locale)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <StoryBar />

      {shownPosts.length > 0 ? (
        <div className="divide-y divide-[var(--border)]">
          {shownPosts.map((post) => (
            <HomeFeedPostCard key={post.id} post={post} />
          ))}
        </div>
      ) : loading ? (
        <div className="space-y-5 px-3 py-5" aria-label={t("social.loadingMatchNotices")}>
          {[0, 1].map((item) => (
            <div key={item} className="animate-pulse border-b border-[var(--border)] pb-5">
              <div className="mb-3 flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[var(--surface-elevated)]" />
                <div className="space-y-2"><div className="h-3 w-28 rounded bg-[var(--surface-elevated)]" /><div className="h-2.5 w-20 rounded bg-[var(--surface-elevated)]" /></div>
              </div>
              <div className="aspect-[4/5] w-full rounded-sm bg-[var(--surface-elevated)]" />
            </div>
          ))}
        </div>
      ) : (
        <section className="px-6 py-16 text-center" aria-live="polite">
          <CalendarDays className="mx-auto h-8 w-8 text-[var(--muted)]" strokeWidth={1.6} />
          <h1 className="mt-4 text-lg font-semibold">{t("social.noMatchNotices")}</h1>
          <p className="mx-auto mt-2 max-w-xs text-sm text-[var(--muted)]">
            {t("social.noMatchNoticesDescription")}
          </p>
          {loadError ? (
            <button type="button" onClick={loadPosts} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] px-4 text-sm font-semibold">
              <RefreshCw className="h-4 w-4" />
              {t("common.tryAgain")}
            </button>
          ) : matchNotices.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setSportFilter("all");
                setDistrictFilter("all");
                setVisibleCount(PAGE_SIZE);
              }}
              className="mt-5 min-h-11 rounded-full border border-[var(--border)] px-4 text-sm font-semibold"
            >
              {t("social.clearFilters")}
            </button>
          ) : (
            <Link href={`/${locale}/post`} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#1F5C42] px-5 text-sm font-semibold text-[#F4F1EA]">
              <CirclePlus className="h-4 w-4" />
              {t("social.postFirstNotice")}
            </Link>
          )}
        </section>
      )}

      {visibleCount < matchNotices.length && (
        <div ref={loadMoreRef} className="h-12" aria-hidden="true" />
      )}
    </section>
  );
}
