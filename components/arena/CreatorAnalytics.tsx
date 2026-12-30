"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Bookmark, ChartNoAxesCombined, Eye, Heart, Lock, MessageCircle, Users } from "lucide-react";
import type { CreatorReport } from "@/lib/creator-analytics";
import { formatLocaleDate, pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { useResource } from "./community-client";

export function CreatorAnalytics() {
  const { locale } = useArena();
  const ta = locale === "ta";
  const [days, setDays] = useState("0");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const { data, error, refresh } = useResource<CreatorReport>(`/api/profile/me/analytics?days=${days}&sort=${sort}&page=${page}`);
  const format = new Intl.NumberFormat(ta ? "ta-IN" : "en-IN");
  const metrics = [
    ["interactions", ta ? "செயல்பாடுகள்" : "Interactions", ChartNoAxesCombined],
    ["views", ta ? "காணொளிப் பார்வைகள்" : "Video views", Eye],
    ["likes", ta ? "விருப்பங்கள்" : "Likes", Heart],
    ["comments", ta ? "கருத்துகள்" : "Comments", MessageCircle],
    ["saves", ta ? "சேமிப்புகள்" : "Saves", Bookmark],
    ["registrations", ta ? "ஏற்ற பதிவுகள்" : "Accepted entries", Users],
  ] as const;
  return <section className="my-4 rounded-2xl border border-line p-3 text-sm wrap-anywhere" id="creator-analytics">
    <div className="arena-row justify-between">
      <h2 className="text-base font-bold">{ta ? "படைப்பாளர் புள்ளிவிவரங்கள்" : "Creator analytics"}</h2>
      <span className="inline-flex items-center gap-1 text-xs text-muted"><Lock size={13}/>{ta ? "நீங்கள் மட்டும்" : "Only you"}</span>
    </div>
    <label className="mt-3 block text-xs font-semibold">{ta ? "வெளியிட்ட காலம்" : "Published"}
      <select className="arena-field" value={days} onChange={e => { setDays(e.target.value); setPage(1); }}>
        <option value="0">{ta ? "எல்லா நேரமும்" : "All time"}</option>
        <option value="30">{ta ? "கடந்த 30 நாட்கள்" : "Last 30 days"}</option>
        <option value="90">{ta ? "கடந்த 90 நாட்கள்" : "Last 90 days"}</option>
      </select>
    </label>
    {error ? <p role="alert">{ta ? "தரவை ஏற்ற முடியவில்லை." : "Analytics unavailable."}
      <button type="button" className="arena-btn ml-2" onClick={refresh}>{ta ? "மீண்டும் முயற்சி" : "Retry"}</button></p> :
    !data ? <p role="status" className="py-5 text-center">{ta ? "ஏற்றுகிறது…" : "Loading analytics…"}</p> :
    !data.total ? <p className="py-4 text-muted">{ta ? "இந்தக் காலத்தில் அங்கீகரிக்கப்பட்ட பதிவுகள் இல்லை." : "No approved posts published in this period."}</p> :
    <>
      <p className="my-3 text-xs leading-relaxed text-muted">{ta
        ? `${data.total} அங்கீகரிக்கப்பட்ட பதிவுகளின் மொத்தத் தரவு. உங்கள் செயல்கள் நீக்கப்பட்டுள்ளன. விருப்பங்கள், கருத்துகள், சேமிப்புகள் சேர்ந்து செயல்பாடுகள். ஒவ்வொரு காணொளிக்கும் ஒரு கணக்கிற்கு ஒரு பார்வை.`
        : `Lifetime counts for ${format.format(data.total)} approved posts, excluding your activity. Interactions include likes, comments and saves. Views count once per signed-in account per video.`}</p>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{metrics.map(([key, label, Icon]) =>
        <div className={`rounded-xl p-3 ${key === "interactions" ? "bg-action text-white" : "bg-soft"}`} key={key}>
          <dt className="flex items-center gap-1.5 text-xs"><Icon className="shrink-0" size={14}/>{label}</dt>
          <dd className="mt-1 text-xl font-bold tabular-nums">{format.format(data.totals[key])}</dd>
        </div>)}
      </dl>
    </>}
    <div className="arena-row mt-4 justify-between">
      <h3 className="font-bold">{ta ? "பதிவு வாரியாக" : "By post"}</h3>
      <select className="arena-field w-auto max-w-full" aria-label={ta ? "வரிசை" : "Sort posts"} value={sort}
        onChange={e => { setSort(e.target.value); setPage(1); }}>
        <option value="recent">{ta ? "புதியவை" : "Newest"}</option>
        <option value="interactions">{ta ? "அதிகச் செயல்பாடுகள்" : "Most interactions"}</option>
        <option value="views">{ta ? "அதிகப் பார்வைகள்" : "Most views"}</option>
        <option value="saves">{ta ? "அதிகச் சேமிப்புகள்" : "Most saves"}</option>
      </select>
    </div>
    <ol className="divide-y divide-line">
      {data?.posts.map(post => <li key={post.id} className="py-3">
        <Link className="flex min-h-11 items-center justify-between gap-3 font-semibold hover:text-link" href={`/${locale}/post/${post.id}`}>
          <span><span className="block text-xs font-normal text-muted">{formatLocaleDate(post.createdAt.slice(0, 10), locale)}</span>
            {pickLocalized(post.title, locale)}</span><ArrowUpRight className="shrink-0 text-link" size={18}/>
        </Link>
        <dl className="arena-row mt-2 gap-x-4 tabular-nums">
          {metrics.map(([key, label, Icon]) => (key === "views" && !post.video) || (key === "registrations" && !post.match) ? null :
            <div className="inline-flex items-center gap-1" key={key} title={label}>
              <dt><span className="sr-only">{label}</span><Icon className={key === "interactions" ? "text-link" : "text-muted"} size={15}/></dt>
              <dd>{format.format(post[key])}</dd>
            </div>)}
        </dl>
      </li>)}
    </ol>
    {(page > 1 || data?.more) && <div className="arena-row justify-between">
      <button className="arena-btn" disabled={page === 1} onClick={() => setPage(page - 1)}>{ta ? "முந்தையது" : "Previous"}</button>
      <span aria-live="polite">{page}</span>
      <button className="arena-btn" disabled={!data?.more} onClick={() => setPage(page + 1)}>{ta ? "அடுத்து" : "Next"}</button>
    </div>}
  </section>;
}
