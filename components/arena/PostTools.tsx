"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { FeedPost } from "@/lib/arena-types";
import { localPublishTime, scheduleLabel, validPublishTime } from "@/lib/post-schedule";
import { useAction, write } from "./community-client";

export function PostTools({ post }: { post: FeedPost }) {
  const { run, busy, ta, locale } = useAction();
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [invalidTime, setInvalidTime] = useState(false);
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
    {post.scheduled && post.publishAt && <p className="mb-2 text-link">
      {ta ? "திட்டமிட்ட நேரம்" : "Scheduled for"}{" "}
      <time dateTime={post.publishAt}>{new Date(post.publishAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</time>
    </p>}
    <div className="arena-row">
      <button className="arena-btn" onClick={() => setEdit(!edit)}>{edit ? (ta ? "ரத்து" : "Cancel") : (ta ? "திருத்து" : "Edit")}</button>
      {post.isDraft ? <button className="arena-btn bg-action text-white" disabled={busy || edit} onClick={()=>change("publish")}>{ta ? "வெளியிடு" : "Publish"}</button> :
        <button className="arena-btn" disabled={busy} onClick={()=>change(post.archived ? "restore" : "archive")}>
          {post.archived ? (ta ? "மீட்டெடு" : "Restore") : (ta ? "காப்பகம்" : "Archive")}</button>}
      <button className="arena-btn text-danger" disabled={busy} onClick={()=>change("delete")}>{ta ? "நீக்கு" : "Delete"}</button>
    </div>
    {!post.archived && !edit && (post.isDraft || post.scheduled) && <details className="mt-2">
      <summary className="cursor-pointer py-3 font-semibold text-link">
        {post.scheduled ? (ta ? "நேரத்தை மாற்று" : "Manage schedule") : (ta ? "பின்னர் வெளியிடத் திட்டமிடு" : "Schedule for later")}
      </summary>
      <form className="space-y-2" onSubmit={e => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const value = localPublishTime(String(fields.get("publishAt")));
        if (!validPublishTime(value, post.date, post.time)) { setInvalidTime(true); return; }
        fields.set("publishAt", value);
        void change("schedule", fields);
      }}>
        <label>{ta ? "வெளியீட்டு நேரம் (உள்ளூர் நேரம்)" : "Publish at (local time)"}
          <input className="arena-field min-w-0" type="datetime-local" required name="publishAt"
            aria-invalid={invalidTime} onChange={() => setInvalidTime(false)} />
        </label>
        {invalidTime && <p role="alert" className="text-danger">{scheduleLabel(ta)}</p>}
        <div className="arena-row">
          <button className="arena-btn" disabled={busy}>{ta ? "பதிவைத் திட்டமிடு" : "Schedule post"}</button>
          {post.scheduled && <button type="button" disabled={busy} className="arena-btn" onClick={() => change("cancelSchedule")}>
            {ta ? "வரைவுக்கு மாற்று" : "Return to drafts"}
          </button>}
        </div>
      </form>
    </details>}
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
