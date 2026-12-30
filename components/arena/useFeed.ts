"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FeedPost } from "@/lib/arena-types";
import type { Trend } from "@/lib/discovery";
import { useArena } from "../ArenaProvider";
import { write } from "./community-client";

interface Page {
  key: string;
  data: FeedPost[];
  cursor?: string | null;
  trending?: Trend[];
  error?: boolean;
  retrying?: boolean;
}

// Mount once per view that renders the post menu (including a standalone detail page).
export function usePostFeedback() {
  const { currentUser, showToast, locale, t } = useArena();
  const [hidden, setHidden] = useState<string[]>([]);
  const pending = useRef(new Set<string>());
  const ta = locale === "ta";
  useEffect(() => {
    let mounted = true;
    const restore = (id: string) => setHidden(ids => ids.filter(item => item !== id));
    const broadcast = (id: string, hiddenNow: boolean) => {
      window.dispatchEvent(new CustomEvent("arena:post-visibility", { detail: { id, hidden: hiddenNow } }));
    };
    const onVisibility = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: unknown; hidden?: unknown }>).detail;
      if (!detail || typeof detail.id !== "string" || typeof detail.hidden !== "boolean") return;
      const id = detail.id;
      if (detail.hidden) setHidden(ids => ids.includes(id) ? ids : [...ids, id]);
      else restore(id);
    };
    const hide = async (event: Event) => {
      const postId: unknown = (event as CustomEvent).detail;
      if (typeof postId !== "string" || pending.current.has(postId)) return;
      if (!currentUser) {
        showToast({ title: t("common.signInRequired"), variant: "info" });
        return;
      }
      pending.current.add(postId);
      setHidden(ids => ids.includes(postId) ? ids : [...ids, postId]);
      broadcast(postId, true);
      try {
        const result = await write<{ postId: string }>("/api/posts/hide", { postId, action: "hide" });
        showToast({
          title: ta ? "பதிவு மறைக்கப்பட்டது." : "Post hidden.",
          undoLabel: ta ? "மீட்டெடு" : "Undo",
          variant: "info",
          onUndo: async () => {
            try {
              await write("/api/posts/hide", { postId: result.postId, action: "undo" });
              if (mounted) restore(postId);
              broadcast(postId, false);
              if (!mounted) window.dispatchEvent(new Event("arena-refresh"));
            } catch {
              showToast({ title: ta ? "மீட்டெடுக்க முடியவில்லை." : "Couldn’t restore this post.", variant: "error" });
            }
          },
        });
      } catch {
        restore(postId);
        broadcast(postId, false);
        showToast({ title: ta ? "பதிவை மறைக்க முடியவில்லை." : "Couldn’t hide this post.", variant: "error" });
      } finally {
        pending.current.delete(postId);
      }
    };
    window.addEventListener("arena:hide-post", hide);
    window.addEventListener("arena:post-visibility", onVisibility);
    return () => {
      mounted = false;
      window.removeEventListener("arena:hide-post", hide);
      window.removeEventListener("arena:post-visibility", onVisibility);
    };
  }, [currentUser, showToast, t, ta]);
  return hidden;
}

export function useFeed(type: "feed" | "reels" = "feed", params = "", following?: string[], enabled = true) {
  const { currentUser } = useArena();
  const hidden = usePostFeedback();
  const url = `/api/posts?type=${type}${params}`;
  const key = JSON.stringify([url, currentUser?.id, following]);
  const [state, setState] = useState<Page>();
  const page = state?.key === key ? state : undefined;
  const end = useRef<HTMLDivElement>(null);
  const loader = useRef<(cursor?: string | null) => void>(() => {});
  const loadPosts = () => loader.current(page?.error ? page.cursor : undefined);
  const refresh = useCallback(() => loader.current(), []);
  useEffect(() => {
    if (!enabled) return;
    let active: AbortController | undefined;
    const load = async (cursor?: string | null) => {
      if (active && cursor) return;
      active?.abort();
      const controller = new AbortController();
      active = controller;
      setState(prev => prev?.key === key && prev.error ? { ...prev, retrying: true } : prev);
      try {
        const response = await fetch(url + (cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""), {
          cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(18000)]),
        });
        if (!response.ok) throw Error();
        const result: Page = await response.json();
        if (!Array.isArray(result.data)) throw Error();
        if (controller.signal.aborted) return;
        setState(prev => {
          const base = cursor && prev?.key === key ? prev : undefined;
          const data = new Map(base?.data.map(post => [post.id, post]));
          for (const post of result.data) {
            if (post.approved && !post.isDraft && !post.archived) data.set(post.id, post);
          }
          return { key, cursor: result.cursor, data: [...data.values()], trending: result.trending ?? base?.trending };
        });
      } catch {
        if (!controller.signal.aborted) setState(prev => prev?.key === key
          ? { ...prev, cursor, error: true, retrying: false }
          : { key, data: [], error: true });
      } finally {
        if (active === controller) active = undefined;
      }
    };
    loader.current = load;
    const timer = setTimeout(refresh, /&(q|tag)=/.test(url) ? 300 : 0);
    window.addEventListener("online", refresh);
    window.addEventListener("arena-refresh", refresh);
    window.addEventListener("arena:connections", refresh);
    return () => {
      clearTimeout(timer);
      active?.abort();
      loader.current = () => {};
      window.removeEventListener("online", refresh);
      window.removeEventListener("arena-refresh", refresh);
      window.removeEventListener("arena:connections", refresh);
    };
  }, [key, url, enabled, refresh]);

  useEffect(() => {
    const node = end.current;
    if (!enabled || !node || !page?.cursor || page.error) return;
    const observer = new IntersectionObserver(([item]) => {
      if (item.isIntersecting) {
        observer.disconnect();
        loader.current(page.cursor);
      }
    }, { rootMargin: "400px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [page, key, enabled]);
  return {
    posts: enabled && page ? page.data.filter(post => !hidden.includes(post.id)) : [],
    trending: page?.trending ?? [], loading: enabled && !page, loadError: page?.error, retrying: page?.retrying, loadPosts, end,
  };
}
