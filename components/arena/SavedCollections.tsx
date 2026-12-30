"use client";

import { useState } from "react";
import Link from "next/link";
import { FolderInput, Lock } from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { useAction, useResource, write } from "./community-client";
import { PostThumbnail } from "./PostThumbnail";
import { ProfileDialog } from "./ProfileTools";

type SavedPost = FeedPost & { collectionName: string };
interface SavedPage { collections: string[]; data: SavedPost[]; more: boolean }

export function SavedCollections() {
  const { ta, locale, busy, run } = useAction();
  const { showToast } = useArena();
  const [page, setPage] = useState(1);
  const [collection, setCollection] = useState("");
  const [editing, setEditing] = useState<SavedPost>();
  const [name, setName] = useState("");
  const { data, error, refresh } = useResource<SavedPage>(`/api/profile/me/saved?collection=${encodeURIComponent(collection)}&page=${page}`);
  const move = ta ? "தொகுப்புக்கு மாற்று" : "Move to collection";
  const title = (post: SavedPost) => pickLocalized(post.title, locale);
  function save(collectionName: string) {
    if (!editing) return;
    void run(async () => {
      await write("/api/profile/me/saved", { itemId: editing.id, collectionName }, "PATCH");
      setEditing(undefined);
      if (collection && collection !== collectionName) {
        setCollection(collectionName);
        setPage(1);
      } else refresh();
      showToast({ title: ta ? "தொகுப்பு புதுப்பிக்கப்பட்டது." : "Collection updated.", variant: "success" });
    });
  }
  return <section className="pt-3">
    <label className="block text-sm font-semibold"><Lock size={14} className="mr-1 inline"/>
      {ta ? "தனிப்பட்ட தொகுப்புகள்" : "Private collections"}
      <select className="arena-field" value={collection} onChange={e => { setPage(1); setCollection(e.target.value); }}>
        <option value="">{ta ? "சேமித்தவை அனைத்தும்" : "All saved"}</option>
        {[...new Set([...(collection ? [collection] : []), ...data?.collections ?? []])].map(item => <option key={item}>{item}</option>)}
      </select>
    </label>
    {error ? <button className="arena-btn" onClick={refresh}>{ta ? "மீண்டும் முயற்சி" : "Could not load saved posts. Retry"}</button> :
      !data ? <p role="status" className="py-6 text-center">{ta ? "ஏற்றுகிறது…" : "Loading…"}</p> :
      !data.data.length ? <p className="py-10 text-center text-sm text-muted">
        {page > 1 || collection || data.more ? (ta ? "இங்கு பதிவுகள் இல்லை." : "No available posts here.") : (ta ? "சேமித்தவை இல்லை." : "Nothing saved yet.")}</p> :
      <div className="mt-2 grid grid-cols-3 gap-1">{data.data.map(post => <div key={post.id} className="min-w-0">
        <Link href={`/${locale}/post/${post.id}`} className="relative block aspect-[3/4] overflow-hidden bg-soft"><PostThumbnail post={post}/></Link>
        <button type="button" className="flex min-h-11 w-full items-center gap-1 px-1 text-xs text-link"
          aria-label={`${move}: ${title(post)}`} aria-haspopup="dialog" onClick={() => { setName(post.collectionName); setEditing(post); }}>
          <FolderInput size={15} className="shrink-0"/><span className="truncate">{post.collectionName || (ta ? "தொகுப்பு" : "Organize")}</span>
        </button>
      </div>)}</div>}
    {(page > 1 || data?.more) && <div className="arena-row justify-between">
      <button className="arena-btn" disabled={page === 1} onClick={() => setPage(page - 1)}>{ta ? "முந்தையது" : "Previous"}</button>
      <span aria-live="polite">{page}</span>
      <button className="arena-btn" disabled={!data?.more} onClick={() => setPage(page + 1)}>{ta ? "அடுத்து" : "Next"}</button>
    </div>}
    {editing && <ProfileDialog label={move} close={() => setEditing(undefined)}>
      <p className="mb-3 line-clamp-2 text-sm text-muted wrap-anywhere">{title(editing)}</p>
      <form onSubmit={e => { e.preventDefault(); save(name.trim()); }}>
        <label className="block text-sm">{ta ? "தொகுப்பின் பெயர்" : "Collection name"}
          <input className="arena-field" required maxLength={40} value={name} onChange={e => setName(e.target.value)}/>
        </label>
        {!!data?.collections.length && <div className="arena-row max-h-[25dvh] overflow-auto py-2">
          {data.collections.map(item => <button type="button" className="arena-btn aria-pressed:text-link" aria-pressed={name === item}
            key={item} onClick={() => setName(item)}>{item}</button>)}
        </div>}
        <button className="arena-btn mt-2 w-full bg-action text-white" disabled={busy || !name.trim()}>{ta ? "சேமி" : "Save"}</button>
        {editing.collectionName && <button type="button" disabled={busy} className="arena-btn mt-2 w-full" onClick={() => save("")}>
          {ta ? "தொகுப்பிலிருந்து நீக்கு" : "Remove from collection"}</button>}
      </form>
    </ProfileDialog>}
  </section>;
}
