"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Medal } from "lucide-react";
import { useArena } from "../ArenaProvider";
import { type Person, useAction, useResource, write } from "./community-client";

interface Row {player:Person;games:number;points:number;assists:number;stops:number;awards:number;side?:string}
interface Cards {rows:Row[];players:Person[];notes:{id:string;period:string;body:string;createdAt:number;score:string}[]}

export function ScoreCards({postId,sport,playerId,edit=false,live=false}:{postId?:string;sport?:string;playerId?:string;edit?:boolean;live?:boolean}){
  const {currentUser}=useArena();
  const {locale,ta,run,busy,t}=useAction();
  const query=new URLSearchParams(postId?{postId}:playerId?{playerId}:{sport:sport!});
  const {data,error,refresh}=useResource<Cards>(currentUser?`/api/sports/cards?${query}`:"");
  const [selected,select]=useState("");
  const act=(fields:object,form?:HTMLFormElement)=>run(async()=>{
    await write("/api/sports/cards",{postId,...fields});form?.reset();refresh();
  });
  useEffect(()=>{
    if(!live||edit)return;
    const timer=setInterval(()=>{if(!document.hidden)refresh();},12000);
    return ()=>clearInterval(timer);
  },[live,edit,refresh]);
  if(!currentUser)return null;
  if(!data)return error?<button className="arena-btn" onClick={refresh}>{t("common.tryAgain")}</button>:null;
  const labels=ta?["புள்ளிகள்","உதவிகள்","தடுப்புகள்"]:["Points","Assists","Stops"];
  const row=data.rows.find(r=>r.player.id===(selected||data.players[0]?.id));
  const heading=playerId?(ta?"வீரர் புள்ளிவிவரம்":"Player statistics"):postId?(ta?"விரிவான ஸ்கோர் அட்டை":"Detailed scorecard"):(ta?"வீரர் தரவரிசை":"Player leaderboard");
  return <section className="space-y-2 border-y border-line py-3 text-sm">
    <h3 className="font-bold">{heading}</h3>
    {!postId&&<p className="text-xs text-muted">{ta?"சமீபத்திய 500 முடிந்த போட்டிகளில் பதிவானவை":"Recorded in the latest 500 completed matches"}</p>}
    {!data.rows.length&&<p className="text-xs text-muted">{ta?"இன்னும் புள்ளிகள் இல்லை.":"No player scores recorded yet."}</p>}
    {data.rows.map((r,i)=><div className="rounded-xl bg-soft p-3" key={r.player.id}>
      {!playerId&&<Link className="block font-semibold text-link wrap-anywhere" href={`/${locale}/u/${r.player.id}`}>{!postId&&`${i+1}. `}{r.player.displayName}
        {r.player.verified&&<BadgeCheck size={15} className="ml-1 inline"/>} {r.side}</Link>}
      <div className="arena-row text-xs">{!postId&&<span>{ta?"போட்டிகள்":"Played"} <b>{r.games}</b></span>}
        {[r.points,r.assists,r.stops].map((n,j)=><span key={j}>{labels[j]} <b>{n}</b></span>)}
        {!!r.awards&&<span className="font-bold"><Medal size={15} className="inline"/> MVP × {r.awards}</span>}
        {playerId&&r.games>=5&&<strong>{ta?"தொடர் வீரர்":"Regular starter"}</strong>}
        {playerId&&r.points>=100&&<strong>{ta?"நூறு புள்ளிகள்":"Century club"}</strong>}
        {edit&&<button className="arena-btn text-danger" disabled={busy} onClick={()=>act({action:"remove",playerId:r.player.id})}>{ta?"நீக்கு":"Remove"}</button>}
      </div></div>)}
    {edit&&<details><summary className="cursor-pointer py-2 font-medium text-link">{ta?"வீரர் புள்ளிகளைப் பதிவு செய்":"Record player stats"}</summary>
      {!data.players.length?<p>{ta?"பதிவுகளை முதலில் ஏற்கவும்.":"Accept registrations to add players."}</p>:<>
        <select className="arena-field" aria-label={ta?"வீரர்":"Registered player"} value={selected||data.players[0].id} onChange={e=>select(e.target.value)}>
          {data.players.map(p=><option key={p.id} value={p.id}>{p.displayName} · @{p.username}</option>)}</select>
        <form key={selected+JSON.stringify(row)} className="space-y-2 py-2" onSubmit={e=>{
          e.preventDefault();const f=new FormData(e.currentTarget);
          void act({action:"line",playerId:selected||data.players[0].id,side:f.get("side"),points:Number(f.get("points")),assists:Number(f.get("assists")),stops:Number(f.get("stops")),award:f.has("award")});
        }}>
          <label>{ta?"அணி":"Team"}<input className="arena-field" name="side" maxLength={60} defaultValue={row?.side}/></label>
          <div className="grid grid-cols-3 gap-2">{(["points","assists","stops"] as const).map((key,i)=><label key={key} className="min-w-0 text-xs">{labels[i]}
            <input name={key} className="arena-field" type="number" min="0" max="100000" required defaultValue={row?.[key]??0}/></label>)}</div>
          <label className="arena-row"><input type="checkbox" name="award" defaultChecked={!!row?.awards}/> MVP</label>
          <button className="arena-btn" disabled={busy}>{ta?"சேமி":"Save player stats"}</button>
        </form></>}
    </details>}
    {postId&&<>
      <h3 className="font-bold">{ta?"வர்ணனை":"Commentary"}</h3>
      {edit&&<form className="space-y-2" onSubmit={e=>{
        e.preventDefault();void act({action:"note",...Object.fromEntries(new FormData(e.currentTarget))},e.currentTarget);
      }}>
        <input name="period" className="arena-field" maxLength={24} aria-label={ta?"நேரம் / ஓவர்":"Minute or over"} placeholder={ta?"நேரம் / ஓவர்":"Minute or over"}/>
        <textarea name="body" className="arena-field" required maxLength={300} aria-label={ta?"வர்ணனை":"Commentary"} placeholder={ta?"போட்டி நிகழ்வு":"Describe the play"}/>
        <button disabled={busy} className="arena-btn">{ta?"வெளியிடு":"Post update"}</button></form>}
      {!data.notes.length&&<p className="text-muted">{ta?"வர்ணனை இல்லை":"No commentary yet."}</p>}
      <ol className="max-h-80 space-y-2 overflow-auto">{data.notes.map(n=><li className="border-l-2 border-link pl-3 wrap-anywhere" key={n.id}>
        <strong>{n.period} {n.score}</strong> <time className="text-xs text-muted">{new Date(n.createdAt).toLocaleTimeString(ta?"ta-IN":"en-IN")}</time>
        <p>{n.body}</p>{edit&&<button className="min-h-10 text-danger" disabled={busy} onClick={()=>act({action:"delete",id:n.id})}>{ta?"நீக்கு":"Remove"}</button>}
      </li>)}</ol>
    </>}
  </section>;
}
