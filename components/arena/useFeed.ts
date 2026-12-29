import { useEffect, useState } from "react";
import type { FeedPost } from "@/lib/arena-types";

export function useFeed(type: "feed" | "reels" = "feed") {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [status, setStatus] = useState<"loading" | "failed" | "ready">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/posts?type=${type}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Feed unavailable");
        const payload = await response.json();
        if (!Array.isArray(payload.data)) throw new Error("Invalid feed");
        if (controller.signal.aborted) return;
        setPosts(payload.data.filter((post: FeedPost) => post.approved && !post.isDraft));
        setStatus("ready");
      })
      .catch(() => { if (!controller.signal.aborted) setStatus("failed"); });
    return () => controller.abort();
  }, [type, attempt]);
  return {
    posts, loading: status === "loading", loadError: status === "failed",
    loadPosts() {
      setStatus("loading");
      setAttempt((n) => n + 1);
    },
  };
}
