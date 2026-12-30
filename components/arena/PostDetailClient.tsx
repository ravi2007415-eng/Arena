"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileQuestion, RefreshCw } from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { useArena } from "../ArenaProvider";
import { HomeFeedPostCard } from "./HomeFeedPostCard";
import { PostTools } from "./PostTools";
import { MatchActions } from "./Sports";

export function PostDetailClient({ postId }: { postId: string }) {
  const { locale, currentUser } = useArena();
  const ta = locale === "ta";
  const [post, setPost] = useState<FeedPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const loadPost = useCallback(() => {
    setLoading(true);
    setNotFound(false);
    setLoadError(false);
    void fetch(`/api/posts/${encodeURIComponent(postId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 404) {
          setNotFound(true);
          return;
        }
        if (!response.ok) throw new Error("Unable to load post");
        const payload = (await response.json()) as { data?: FeedPost };
        if (payload.data) setPost(payload.data);
        else setNotFound(true);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [postId]);

  useEffect(() => {
    let active = true;
    void fetch(`/api/posts/${encodeURIComponent(postId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (response.status === 404) {
          setNotFound(true);
          return;
        }
        if (!response.ok) throw new Error("Unable to load post");
        const payload = (await response.json()) as { data?: FeedPost };
        if (!active) return;
        if (payload.data) setPost(payload.data);
        else setNotFound(true);
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [postId]);

  useEffect(() => {
    const onUpdated = (event: Event) => {
      if ((event as CustomEvent<string>).detail === postId) loadPost();
    };
    window.addEventListener("arena:post-updated", onUpdated);
    return () => window.removeEventListener("arena:post-updated", onUpdated);
  }, [postId, loadPost]);

  return (
    <section aria-labelledby="post-detail-title">
      <div className="flex min-h-12 items-center gap-2 px-3">
        <Link
          href={`/${locale}`}
          aria-label={ta ? "பின்செல்" : "Go back"}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 id="post-detail-title" className="text-base font-semibold">
          {ta ? "பதிவு" : "Post"}
        </h1>
      </div>

      {loading ? (
        <div className="animate-pulse border-y border-[var(--border)] pb-5" aria-label={ta ? "ஏற்றுகிறது" : "Loading"}>
          <div className="flex items-center gap-3 px-3 py-3">
            <div className="h-10 w-10 rounded-full bg-[var(--surface-elevated)]" />
            <div className="space-y-2">
              <div className="h-3 w-28 rounded bg-[var(--surface-elevated)]" />
              <div className="h-2.5 w-20 rounded bg-[var(--surface-elevated)]" />
            </div>
          </div>
          <div className="aspect-[4/5] w-full bg-[var(--surface-elevated)]" />
        </div>
      ) : post && !notFound && !loadError ? (
        <>
          {currentUser?.id === post.authorId && <PostTools post={post}/>}
          <HomeFeedPostCard post={post} />
          {post.type === "match" && post.approved && !post.archived && !post.isDraft && !post.scheduled && <MatchActions post={post}/>}
        </>
      ) : (
        <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
          <FileQuestion className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
          <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
            {notFound
              ? (ta ? "இந்தப் பதிவு கிடைக்கவில்லை." : "This post is not available.")
              : (ta ? "ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்." : "Could not load. Please try again.")}
          </p>
          {loadError && (
            <button type="button" onClick={loadPost} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
              <RefreshCw className="h-4 w-4" />
              {ta ? "மீண்டும் முயற்சி" : "Try again"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
