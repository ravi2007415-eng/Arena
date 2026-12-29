"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { FeedPost } from "@/lib/arena-types";
import { useAction, write } from "./community-client";

export function PostTools({ post }: { post: FeedPost }) {
  const { run, busy, ta, locale } = useAction();
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const change = (action: string, fields?: FormData) => run(async () => {
    if (action === "delete" && !confirm(ta ? "நிரந்தரமாக நீக்கவா?" : "Permanently delete this post?")) return;
    await write(`/api/posts/${post.id}`, { action, ...(fields && Object.fromEntries(fields)) }, action === "delete" ? "DELETE" : "PATCH");
    if (action === "delete" || action === "archive") {
      router.push(`/${locale}/profile`);
      router.refresh();
      return;
    }
    window.dispatchEvent(new CustomEvent("arena:post-updated", { detail: post.id }));
  });
  return <div className="mx-3 mb-3 text-sm">
    <div className="arena-row">
      <button className="arena-btn" onClick={() => setEdit(!edit)}>{edit ? (ta ? "ரத்து" : "Cancel") : (ta ? "திருத்து" : "Edit")}</button>
      {post.isDraft ? <button className="arena-btn bg-action text-white" disabled={busy || edit} onClick={()=>change("publish")}>{ta ? "வெளியிடு" : "Publish"}</button> :
        <button className="arena-btn" disabled={busy} onClick={()=>change(post.archived ? "restore" : "archive")}>
          {post.archived ? (ta ? "மீட்டெடு" : "Restore") : (ta ? "காப்பகம்" : "Archive")}</button>}
      <button className="arena-btn text-danger" disabled={busy} onClick={()=>change("delete")}>{ta ? "நீக்கு" : "Delete"}</button>
    </div>
    {edit && <form className="mt-3 space-y-2" onSubmit={e => {e.preventDefault(); void change("edit", new FormData(e.currentTarget));}}>
      <label>{ta ? "தலைப்பு" : "Title"}<input name="titleEn" className="arena-field" defaultValue={post.title.en} minLength={5} maxLength={120} required/></label>
      <label>{ta ? "தமிழ் தலைப்பு" : "Tamil title"}<input name="titleTa" className="arena-field" defaultValue={post.title.ta===post.title.en?"":post.title.ta} maxLength={120}/></label>
      <label>{ta ? "விவரம்" : "Caption"}<textarea name="contentEn" className="arena-field" defaultValue={post.content.en} maxLength={1000}/></label>
      <label>{ta ? "தமிழ் விவரம்" : "Tamil caption"}<textarea name="contentTa" className="arena-field" defaultValue={post.content.ta===post.content.en?"":post.content.ta} maxLength={1000}/></label>
      {post.type==="match" && <>
        <label>{ta?"இடம்":"Venue"}<input name="venue" className="arena-field" defaultValue={post.venue} maxLength={160}/></label>
        <label>{ta?"தேதி":"Date"}<input name="date" type="date" className="arena-field" defaultValue={post.date}/></label>
        <label>{ta?"நேரம்":"Time"}<input name="time" type="time" className="arena-field" defaultValue={post.time}/></label>
      </>}
      {!post.isDraft && <p className="text-xs text-muted">{ta ? "அமைப்பாளர் திருத்தங்களுக்கு மீண்டும் ஒப்புதல் தேவை." : "Organizer edits go back for approval."}</p>}
      <button className="arena-btn bg-action text-white" disabled={busy}>{ta?"சேமி":"Save changes"}</button>
    </form>}
  </div>;
}
