"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Compass, RefreshCw, Search } from "lucide-react";
import { useFeed } from "./useFeed";
import { PostThumbnail } from "./PostThumbnail";
import { pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { PeopleSearch } from "./People";
import { SPORT_IDS } from "@/lib/sport-themes";

export function ExploreClient() {
  const { locale, t, districts } = useArena();
  const ta = locale === "ta";
  const [query, setQuery] = useState("");
  const term = query.toLowerCase().trim();
  const translated = term && (SPORT_IDS.find(id=>t(`sports.${id}`).toLowerCase()===term) ??
    districts.find(d=>pickLocalized(d.name,locale).toLowerCase()===term)?.id ?? term);
  const { posts, loading, loadError, loadPosts, end } = useFeed("feed",translated?`&q=${encodeURIComponent(translated)}`:"");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return posts;
    return posts.filter((post) => {
      const haystack = [
        post.title?.en, post.title?.ta,
        post.content?.en, post.content?.ta,
        post.authorName?.en, post.authorName?.ta,
        post.sport, t(`sports.${post.sport}`), post.districtId, post.venue,
        pickLocalized(districts.find(d => d.id === post.districtId)?.name, locale),
      ].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(needle);
    });
  }, [posts, query, t, districts, locale]);

  return (
    <section className="px-3 py-5 sm:px-0" aria-labelledby="explore-title">
      <h1 id="explore-title" className="px-1 text-xl font-semibold">
        {t("social.exploreTitle")}
      </h1>

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={ta ? "நபர், #குறிச்சொல், விளையாட்டு, இடம்" : "People, #tags, sports, places"}
          aria-label={ta ? "தேடு" : "Search"}
          className="h-11 w-full rounded-xl bg-soft pl-9 pr-4 text-sm"
        />
      </div>

      <PeopleSearch query={query}/>
      {loading ? (
        <div className="mt-3 grid grid-cols-3 gap-1" aria-label={ta ? "ஏற்றுகிறது" : "Loading"}>
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="aspect-square animate-pulse bg-[var(--surface-elevated)]" />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="mt-3 grid grid-cols-3 gap-1">
          {filtered.map((post) => (
            <Link
              key={post.id}
              href={`/${locale}/post/${post.id}`}
              className="relative block aspect-[3/4] overflow-hidden bg-soft"
            >
              <PostThumbnail post={post} />
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
          <Compass className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
          <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
            {loadError
              ? (ta ? "ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்." : "Could not load. Please try again.")
              : query
                ? (ta ? "தேடலுக்கு முடிவு இல்லை." : "No results for your search.")
                : t("social.exploreDescription")}
          </p>
          {loadError ? (
            <button type="button" onClick={loadPosts} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
              <RefreshCw className="h-4 w-4" />
              {ta ? "மீண்டும் முயற்சி" : "Try again"}
            </button>
          ) : (
            <Link href={`/${locale}`} className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
              {ta ? "முகப்புக்குச் செல்" : "Go to Home"}
            </Link>
          )}
        </div>
      )}
      <div ref={end}/>
    </section>
  );
}
