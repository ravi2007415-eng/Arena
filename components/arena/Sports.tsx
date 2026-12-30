"use client";
import { useState } from "react";
import { Bell, MapPin, Trophy, Users } from "lucide-react";
import Link from "next/link";
import type { FeedPost } from "@/lib/arena-types";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { PersonLink } from "./People";
import { type Person, useAction, useResource, write } from "./community-client";

interface Team {
  id: string; name: string; sport: string; size: number; mine: boolean;
  joined: boolean; requested: boolean; members?: Person[]; requests?: Person[];
}
interface League {
  teams: Team[];
  entries: { userId: string; postId: string; teamId: string; player?: Person; team?: string; status: string }[];
  reminder: boolean;
  now: number;
  results: { id: string; sport: string; result: NonNullable<FeedPost["result"]> }[];
}
function useSports(postId?: string) {
  const { currentUser } = useArena();
  const { data, refresh, error } = useResource<League>(currentUser ? `/api/sports${postId?`?postId=${postId}`:""}` : "");
  const { ta, locale, run, busy, t } = useAction();
  const send = (action: string, fields: object = {}) => run(async () => {
    await write("/api/sports", { action, postId, ...fields });
    refresh();
  });
  const fallback = !currentUser ? <Link className="arena-btn" href={`/${locale}/profile`}>{ta?"உள்நுழை":"Sign in"}</Link> :
    error ? <button onClick={refresh} className="arena-btn">{t("common.tryAgain")}</button> : "…";
  return { currentUser, data, send, busy, fallback, locale, ta, t };
}
export function MatchActions({ post }: { post: FeedPost }) {
  const { currentUser, data, send, busy, fallback, locale, ta } = useSports(post.id);
  const owner = currentUser?.id === post.authorId;
  // The server supplies its clock with the sports payload so SSR and client agree.
  const now = data?.now;
  const upcoming = !post.date || now === undefined || Date.parse(`${post.date}T${post.time || "09:00"}:00+05:30`) > now;
  const myEntry = data?.entries.find(e => e.userId === currentUser?.id);
  const result = data ? data.results[0]?.result : post.result;
  const teams = data?.teams.filter(t => t.mine && t.sport===post.sport) ?? [];
  const status = (s: string) => !ta ? s : s==="pending"?"காத்திருப்பு":s==="accepted"?"ஏற்கப்பட்டது":"நிராகரிப்பு";
  return <section id="match" className="arena-panel mx-3 mb-6 space-y-3 text-sm">
    <h2 className="text-lg font-bold">{post.tournament ? (ta?"தொடர் போட்டி":"Tournament") : (ta?"போட்டி":"Match")}</h2>
    {post.venue && <a className="arena-row min-h-11 font-semibold text-link" target="_blank" rel="noopener noreferrer"
      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${post.venue}, ${post.districtId}, Tamil Nadu`)}`}><MapPin size={17}/>{post.venue} ↗</a>}
    {result && <p className="rounded-xl bg-soft p-4 text-center text-lg font-bold">{result.home} {result.a} – {result.b} {result.away}
      <span className="mt-2 block text-sm text-link">{result.a===result.b ? (ta?"சமநிலை":"Draw") : `${ta?"வெற்றி":"Winner"} · ${result.a>result.b?result.home:result.away}`}</span></p>}
    {!data ? fallback : <>
      {!result && upcoming && <div className="arena-row">
        {myEntry ? <><strong>{status(myEntry.status)}</strong><button disabled={busy} className="arena-btn" onClick={()=>send("withdraw",{teamId:myEntry.teamId})}>{ta?"விலகு":"Withdraw"}</button></> :
          !post.tournament ? <button className="arena-btn bg-action text-white" disabled={busy} onClick={()=>send("join")}>{ta?"போட்டியில் சேர்":"Join match"}</button> :
          teams.length ? teams.map(t=><button key={t.id} className="arena-btn bg-action text-white" disabled={busy} onClick={()=>send("join",{teamId:t.id})}>{ta?"விண்ணப்பி":"Apply"} · {t.name}</button>) :
          <Link className="arena-btn" href={`/${locale}/sports`}>{ta?"அணியை உருவாக்கு":"Create a team to apply"}</Link>}
        {post.date && <button className="arena-btn" disabled={busy} onClick={()=>send(data.reminder?"cancel":"remind")}><Bell size={16}/>{data.reminder?(ta?"நினைவூட்டலை ரத்து செய்":"Cancel reminder"):(ta?"ஒரு மணி நேரம் முன் நினைவூட்டு":"Remind me 1h before")}</button>}
      </div>}
      {!upcoming && !result && <p>{ta?"பதிவு முடிந்தது":"Registration closed"}</p>}
      {owner && <><details><summary className="cursor-pointer py-3 font-semibold">{ta?"பதிவுகள்":"Registrations"} · {data.entries.length}</summary>
        {data.entries.map(e=><div key={e.userId+e.teamId} className="arena-row border-t border-line py-2">
          {e.player && <PersonLink person={e.player}/>}<span>{e.team} · {status(e.status)}</span>
          {e.status==="pending" && <><button className="arena-btn" disabled={busy} onClick={()=>send("approve",{teamId:e.teamId})}>{ta?"ஏற்க":"Approve"}</button>
          <button className="arena-btn" disabled={busy} onClick={()=>send("reject",{teamId:e.teamId})}>{ta?"மறுக்க":"Reject"}</button></>}
        </div>)}</details>
        <details><summary className="cursor-pointer py-2 font-semibold">{ta?"முடிவை வெளியிடு":"Record result"}</summary>
          <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);
            void send("result",{home:f.get("home"),away:f.get("away"),a:Number(f.get("a")),b:Number(f.get("b"))});}}>
            {(["home","away"] as const).map((name,i)=><div className="grid grid-cols-[1fr_5rem] gap-2" key={name}>
              <input className="arena-field" name={name} defaultValue={result?.[name]} placeholder={`${ta?"அணி":"Team"} ${i+1}`} required maxLength={60}/>
              <input className="arena-field" name={i?"b":"a"} defaultValue={result?.[i?"b":"a"]} type="number" aria-label={`${ta?"புள்ளிகள்":"Score"} ${i+1}`} min={0} max={100000} required/>
            </div>)}
            <button disabled={busy} className="arena-btn bg-action text-white">{ta?"முடிவைச் சேமி":"Save score"}</button>
          </form></details></>}
    </>}
    <Link className="block py-2 font-semibold text-link" href={`/${locale}/sports`}>{ta?"அணிகள் மற்றும் தரவரிசை":"Teams & standings"} →</Link>
  </section>;
}

export function Sports() {
  const { data, send, busy, fallback, ta, t, locale, currentUser } = useSports();
  const [sport,setSport] = useState("cricket");
  const [ranking,setRanking] = useState(false);
  const teams = data?.teams.filter(t=>t.sport===sport) ?? [];
  const scores = data?.results.filter(r=>r.sport===sport) ?? [];
  const table = new Map<string,number>();
  for (const { result: {home,away,a,b} } of scores) {
    table.set(home,(table.get(home)??0)+(a>b?3:a===b?1:0));
    table.set(away,(table.get(away)??0)+(b>a?3:a===b?1:0));
  }
  return <section className="space-y-4 px-3 py-6 text-sm">
    <h1 className="text-2xl font-bold">{ta?"விளையாட்டு மையம்":"Sports hub"}</h1>
    <div className="grid grid-cols-2 border-b border-line">
      <button aria-pressed={!ranking} className="feed-tab arena-row justify-center" onClick={()=>setRanking(false)}><Users size={18}/>{ta?"அணிகள்":"Teams"}</button>
      <button aria-pressed={ranking} className="feed-tab arena-row justify-center" onClick={()=>setRanking(true)}><Trophy size={18}/>{ta?"தரவரிசை":"Standings"}</button>
    </div>
    <select className="arena-field" aria-label={t("social.sportFilter")} value={sport} onChange={e=>setSport(e.target.value)}>
      {SPORT_IDS.map(s=><option value={s} key={s}>{t(`sports.${s}`)}</option>)}
    </select>
    {!data ? fallback : ranking ? <>
      <p className="text-muted">{ta?"வெற்றி 3 · சமநிலை 1 · தோல்வி 0":"Win 3 · Draw 1 · Loss 0"}</p>
      {Array.from(table).sort((a,b)=>b[1]-a[1]).map(([name,pts],i)=><div className="arena-row border-b border-line py-2" key={name}>
        <span className="text-muted">{i+1}</span><strong className="flex-1 wrap-anywhere">{name}</strong><b>{pts}</b></div>)}
      <h2 className="text-lg font-bold">{ta?"முடிவுகள்":"Results"}</h2>
      {!scores.length && <p>{ta?"முடிவுகள் இல்லை":"No results yet."}</p>}
      {scores.map(({id,result:r})=><Link className="block rounded-xl bg-soft p-3 text-center font-bold" href={`/${locale}/post/${id}`} key={id}>{r.home} {r.a} – {r.b} {r.away}</Link>)}
    </> : <>
      <form className="grid grid-cols-[1fr_auto] items-center gap-2" onSubmit={e=>{e.preventDefault();void send("create",{sport,name:new FormData(e.currentTarget).get("name")});}}>
        <input name="name" required minLength={2} maxLength={60} className="arena-field" placeholder={ta?"அணியின் பெயர்":"Team name"}/>
        <button className="arena-btn bg-action text-white" disabled={busy}>{ta?"உருவாக்கு":"Create team"}</button>
      </form>
      {teams.map(team=>{
        const act=(action:string,target?:string)=>send(action,{target,teamId:team.id});
        return <article key={team.id} className="arena-panel space-y-2">
          <div className="arena-row"><h2 className="flex-1 text-lg font-bold">{team.name}</h2><Users size={16}/>{team.size}</div>
          {team.mine ? <>
            {[...(team.requests??[]),...(team.members??[])].map(p=>{
              const pending=team.requests?.some(u=>u.id===p.id);
              return <div className="arena-row" key={p.id}><PersonLink person={p}/>
                {pending && <button className="arena-btn" disabled={busy} onClick={()=>act("accept",p.id)}>{ta?"ஏற்க":"Accept"}</button>}
                {p.id!==currentUser?.id && <button className="arena-btn text-danger" disabled={busy} onClick={()=>act(pending?"decline":"remove",p.id)}>{ta?"நீக்கு":"Remove"}</button>}</div>;
            })}
            <button className="min-h-11 text-danger" disabled={busy} onClick={()=>confirm(ta?"அணியை நீக்கவா?":"Disband team and cancel applications?") && act("disband")}>{ta?"அணியை நீக்கு":"Disband team"}</button>
          </> : <button disabled={busy} className="arena-btn" onClick={()=>act(team.joined||team.requested?"leave":"apply")}>{team.joined?(ta?"விலகு":"Leave team"):team.requested?(ta?"ரத்து செய்":"Cancel request"):(ta?"சேர விருப்பம்":"Request to join")}</button>}
        </article>;
      })}
      {!teams.length && <p className="text-center text-muted">{ta?"முதல் அணியை உருவாக்குங்கள்.":"Create the first team for this sport."}</p>}
      <h2 className="font-bold">{ta?"எனது பதிவுகள்":"My registrations"}</h2>
      {data.entries.map(e=><Link className="block py-2 text-link" href={`/${locale}/post/${e.postId}`} key={e.postId+e.teamId}>{e.team || (ta?"போட்டி":"Match")} · {ta ? (e.status==="accepted"?"ஏற்கப்பட்டது":e.status==="pending"?"காத்திருப்பு":"நிராகரிப்பு") : e.status} →</Link>)}
    </>}
  </section>;
}
