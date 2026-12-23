"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Compass, RefreshCw, Search } from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { SportGlyph } from "./SportGraphics";

export function ExploreClient() {
  const { locale } = useArena();
  const ta = locale === "ta";
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState("");

  const loadPosts = () => {
    setLoading(true);
    setLoadError(false);
    void fetch("/api/posts", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load posts");
        const payload = (await response.json()) as { data?: FeedPost[] };
        setPosts(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    void fetch("/api/posts", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load posts");
        const payload = (await response.json()) as { data?: FeedPost[] };
        if (active) setPosts(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return posts;
    return posts.filter((post) => {
      const haystack = [
        post.title?.en, post.title?.ta,
        post.content?.en, post.content?.ta,
        post.authorName?.en, post.authorName?.ta,
        post.sport,
      ].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(needle);
    });
  }, [posts, query]);

  return (
    <section className="px-3 py-5 sm:px-0" aria-labelledby="explore-title">
      <h1 id="explore-title" className="px-1 text-xl font-semibold">
        {ta ? "போட்டி அறிவிப்புகளை ஆராயுங்கள்" : "Explore match notices"}
      </h1>

      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={ta ? "தேடு - விளையாட்டு, தலைப்பு, அமைப்பாளர்" : "Search sports, title, organizer"}
          aria-label={ta ? "தேடு" : "Search"}
          className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface)] pl-9 pr-4 text-sm outline-none focus:border-[#1F5C42]"
        />
      </div>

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
              className="relative block aspect-square overflow-hidden bg-[var(--surface-elevated)]"
            >
              {post.mediaUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={post.mediaUrl}
                  alt={pickLocalized(post.title, locale)}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#1F5C42] p-2 text-center text-[#F4F1EA]">
                  <SportGlyph sport={post.sport} className="h-5 w-5" />
                  <span className="line-clamp-3 text-[11px] font-semibold leading-tight">
                    {pickLocalized(post.title, locale)}
                  </span>
                </span>
              )}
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
                : (ta ? "புதிய போட்டி அறிவிப்புகள் பகிரப்பட்டதும் இங்கே தோன்றும்." : "New match notices will appear here as they are shared.")}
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
    </section>
  );
}
