"use client";
import { useEffect, useRef, useState } from "react";
import type { FeedPost } from "@/lib/arena-types";

export function useFeed(type: "feed" | "reels" = "feed", params = "", following?: string[]) {
  const url = `/api/posts?type=${type}${params}`;
  const [page, setPage] = useState<{ url: string; data: FeedPost[]; cursor?: string; error?: boolean }>();
  const end = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const loadPosts = () => setAttempt(n => n+1);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    const load = async (cursor?: string) => {
      if (pending) return;
      pending = true;
      try {
        const response = await fetch(url+(cursor?`&cursor=${encodeURIComponent(cursor)}`:""), {
          cache: "no-store", signal: AbortSignal.any([controller.signal,AbortSignal.timeout(18000)]),
        });
        if (!response.ok) throw Error();
        const result: { data: FeedPost[]; cursor?: string } = await response.json();
        if (!Array.isArray(result.data)) throw Error();
        if (!controller.signal.aborted) setPage(prev=>({ url, cursor: result.cursor, data: [
          ...(cursor && prev?.url===url ? prev.data : []), ...result.data.filter(p=>p.approved && !p.isDraft && !p.archived),
        ] }));
      } catch {
        // Keep already loaded posts (and the next cursor) so "Try again" can retry.
        if (!controller.signal.aborted) setPage(prev=>prev?.url===url
          ? { ...prev, error: true }
          : { url, data: [], error: true });
      } finally { pending = false; }
    };
    const node = end.current;
    const next = () => { if (node?.dataset.cursor) void load(node.dataset.cursor); };
    const timer = setTimeout(()=>void load(),url.includes("&q=")?300:0);
    node?.addEventListener("arena-more",next);
    window.addEventListener("online",loadPosts);
    window.addEventListener("arena-refresh",loadPosts);
    return () => {
      clearTimeout(timer); controller.abort();
      node?.removeEventListener("arena-more",next);
      window.removeEventListener("online",loadPosts);
      window.removeEventListener("arena-refresh",loadPosts);
    };
  },[url,attempt,following]);
  useEffect(()=>{
    const node=end.current;
    if (!node || page?.url!==url || !page.cursor || page.error) return;
    node.dataset.cursor=page.cursor;
    const observer=new IntersectionObserver(([item])=>{
      if (item.isIntersecting) node.dispatchEvent(new Event("arena-more"));
    },{rootMargin:"400px"});
    observer.observe(node);
    return ()=>observer.disconnect();
  },[page,url]);
  return {posts:page?.url===url?page.data:[],loading:page?.url!==url,loadError:page?.url===url&&page.error,loadPosts,end};
}
