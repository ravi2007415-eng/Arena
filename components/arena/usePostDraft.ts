"use client";

import { useEffect, useRef, useState } from "react";
import type { MatchLevel, SportId } from "@/lib/arena-types";
import type { ComposerItem } from "@/lib/composer-media";
import { MEDIA_LIMIT } from "@/lib/post-media";

function blank(mediaPost: boolean, districtId: string) {
  return {
    mediaPost, districtId, sport: "volleyball" as SportId, matchLevel: "local" as MatchLevel,
    titleEn: "", titleTa: "", contentEn: "", contentTa: "", mediaUrl: "",
    date: "", time: "", venue: "", tournament: false, feeEn: "", feeTa: "", checkout: "",
    publishTime: null as string | null,
    items: [] as ComposerItem[],
  };
}
type Draft = ReturnType<typeof blank>;

// Keep File objects out of web storage and the server until explicit submission.
function openDrafts() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("arena-composer", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onerror = request.onblocked = () => reject(Error("storage"));
    request.onsuccess = () => resolve(request.result);
  });
}

export function usePostDraft(user: string | undefined, initialMedia: boolean, district: string) {
  const [draft, setDraft] = useState(() => blank(initialMedia, district));
  const [status, setStatus] = useState<"idle" | "unavailable" | "saved" | "restored" | "saving">("idle");
  const store = useRef<IDBDatabase | null>(null);
  const pending = useRef<Draft | null>(null);
  const flush = useRef<() => void>(() => {});
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!user) return;
    let live = true;
    const unavailable = () => { if (live) setStatus("unavailable"); };
    const write = () => {
      window.clearTimeout(timer.current);
      if (!store.current || !pending.current) return;
      try {
        const data = pending.current;
        const tx = store.current.transaction("drafts", "readwrite");
        const items = data.items.filter(item => item.file.size <= MEDIA_LIMIT);
        tx.objectStore("drafts").put({ ...data, items }, user);
        tx.oncomplete = () => {
          if (live && !pending.current) setStatus("saved");
        };
        tx.onabort = unavailable;
        pending.current = null;
      } catch { unavailable(); }
    };
    flush.current = write;
    void openDrafts().then(db => {
      if (!live) { db.close(); return; }
      store.current = db;
      const request = db.transaction("drafts").objectStore("drafts").get(user);
      request.onerror = unavailable;
      request.onsuccess = () => {
        if (!live) return;
        if (pending.current) { write(); return; }
        if (request.result) {
          setDraft(request.result);
          setStatus("restored");
        }
      };
    }).catch(unavailable);
    window.addEventListener("pagehide", write);
    return () => {
      live = false;
      window.removeEventListener("pagehide", write);
      write();
      store.current?.close();
      store.current = null;
    };
  }, [user]);

  function update(changes: Partial<Draft>) {
    const next = { ...draft, ...changes };
    setDraft(next);
    pending.current = next;
    if (status !== "unavailable") setStatus("saving");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => flush.current(), 500);
  }
  function reset() {
    pending.current = null;
    window.clearTimeout(timer.current);
    setDraft(blank(draft.mediaPost, district));
    setStatus("idle");
    if (user && store.current) {
      try {
        const tx = store.current.transaction("drafts", "readwrite");
        tx.objectStore("drafts").delete(user);
        tx.onabort = () => setStatus("unavailable");
      } catch { setStatus("unavailable"); }
    }
  }
  return { draft, update, reset, status };
}
