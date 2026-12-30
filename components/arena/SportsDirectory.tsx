"use client";
import { useEffect, useState } from "react";
import { DISTRICTS } from "@/lib/districts";
import { indiaDate } from "@/lib/sports";
import { type Person, useAction, useResource, write } from "./community-client";
import { PersonLink } from "./People";

type Directory={
  canList:boolean;
  players:(Person&{eligible:string[];experience?:string})[];
  invites:{id:string;name:string}[];
  slots:{id:string;start:number;ground:string;district:string;owner:boolean;mine:boolean;booked:boolean;by?:string}[];
};
export function SportsDirectory({sport,grounds,clubs,update}:{sport:string;grounds:boolean;clubs:{id:string;name:string}[];update:()=>void}){
  const {locale,ta,run,busy,t}=useAction();
  const [filter,setFilter]=useState(""),[day,setDay]=useState("");
  const {data,error,refresh}=useResource<Directory>(`/api/sports/directory?sport=${sport}`);
  useEffect(()=>{
    if(!grounds)return;
    const timer=setInterval(()=>{if(!document.hidden)refresh();},20000);
    return ()=>clearInterval(timer);
  },[grounds,refresh]);
  const act=(action:string,fields:object)=>run(async()=>{
    try{await write("/api/sports/directory",{action,sport,...fields});update();}
    finally{refresh();}
  });
  if(!data)return error?<button className="arena-btn" onClick={refresh}>{t("common.tryAgain")}</button>:<p role="status">…</p>;
  if(!grounds){
    const players=data.players.filter(p=>[p.displayName,p.position,p.experience,p.username].join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
    return <>
      {data.invites.map(c=><div key={c.id} className="arena-panel arena-row">
        <strong>{ta?"அழைப்பு":"Invitation"} · {c.name}</strong>
        <button className="arena-btn bg-action text-white" disabled={busy} onClick={()=>act("accept",{id:c.id})}>{ta?"சேர்":"Join"}</button>
        <button className="arena-btn" disabled={busy} onClick={()=>act("decline",{id:c.id})}>{ta?"மறுக்க":"Decline"}</button>
      </div>)}
      <h2 className="text-lg font-bold">{ta?"விளையாடத் தயாரானவர்கள்":"Available players"} · {players.length}</h2>
      <input className="arena-field" type="search" value={filter} onChange={e=>setFilter(e.target.value)}
        placeholder={ta?"பெயர், நிலை, அனுபவம்":"Name, position or experience"} aria-label={ta?"வீரர் தேடல்":"Scout players"}/>
      {!players.length&&<p className="text-muted">{ta?"சுயவிவரத்தில் விளையாட்டையும் விளையாடத் தயார் என்பதையும் தேர்ந்தெடுக்கவும்.":"Add your sport and select Available to play on your profile to appear here."}</p>}
      {players.map(p=><article key={p.id} className="border-b border-line pb-3">
        <PersonLink person={p}/><p className="text-muted">{[p.position,p.experience].filter(Boolean).join(" · ")}</p>
        <div className="arena-row">{clubs.filter(c=>p.eligible.includes(c.id)).map(c=>
          <button className="arena-btn" disabled={busy} key={c.id} onClick={()=>act("invite",{id:c.id,target:p.id})}>{ta?"அழை":"Invite to"} · {c.name}</button>)}</div>
      </article>)}
    </>;
  }
  const slots=data.slots.filter(s=>(!day||indiaDate(s.start)===day)&&(!filter||filter===s.district));
  const districts=DISTRICTS.map(d=><option key={d.id} value={d.id}>{d.name[locale]}</option>);
  return <>
    <h2 className="text-lg font-bold">{ta?"மைதான முன்பதிவு":"Ground booking"}</h2>
    <p className="text-muted">{ta?"ஒரு மணி நேரம் · இந்திய நேரம்":"One-hour slots · India Standard Time"}</p>
    {data.canList&&<details><summary className="cursor-pointer py-2 font-semibold text-link">{ta?"நேரம் சேர்க்க":"List an available slot"}</summary>
      <form className="arena-panel space-y-2" onSubmit={e=>{e.preventDefault();void act("list",Object.fromEntries(new FormData(e.currentTarget)));}}>
        <label>{ta?"மைதானப் பெயர், முகவரி":"Ground name and address"}<input className="arena-field" name="ground" required minLength={2} maxLength={80}/></label>
        <label>{ta?"மாவட்டம்":"District"}<select className="arena-field" name="district">{districts}</select></label>
        <div className="grid grid-cols-2 gap-2"><label>{ta?"தேதி":"Date"}<input type="date" name="date" className="arena-field min-w-0" required/></label>
          <label>{ta?"தொடக்கம்":"Starts"}<select name="time" className="arena-field" defaultValue="09:00">{Array.from({length:24},(_,i)=><option key={i}>{String(i).padStart(2,"0")}:00</option>)}</select></label></div>
        <button className="arena-btn bg-action text-white" disabled={busy}>{ta?"சேர்":"Publish slot"}</button>
      </form></details>}
    <div className="grid grid-cols-2 gap-2">
      <select className="arena-field" aria-label={ta?"மாவட்டம்":"Filter district"} value={filter} onChange={e=>setFilter(e.target.value)}><option value="">{ta?"அனைத்து மாவட்டங்கள்":"All districts"}</option>{districts}</select>
      <input type="date" className="arena-field min-w-0" aria-label={ta?"தேதி":"Filter date"} value={day} onChange={e=>setDay(e.target.value)}/>
    </div>
    {!slots.length&&<p className="text-muted">{ta?"நேரங்கள் இல்லை":"No upcoming slots."}</p>}
    {slots.map(s=><article key={s.id} className="arena-panel arena-row">
      <div className="min-w-0 flex-1 wrap-anywhere"><strong>{s.ground}</strong>
        <p className="text-muted">{DISTRICTS.find(d=>d.id===s.district)?.name[locale]} · {new Date(s.start).toLocaleString(ta?"ta-IN":"en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})}</p>
        {s.by&&<p>{s.by}</p>}</div>
      {s.booked&&!s.mine?<span>{ta?"பதிவானது":"Booked"}</span>:
        <button className="arena-btn" disabled={busy} onClick={()=>act(s.owner?"remove":s.mine?"release":"reserve",{id:s.id})}>
          {s.owner?(ta?"நீக்கு":"Remove"):s.mine?(ta?"பதிவை ரத்து செய்":"Cancel booking"):(ta?"பதிவு செய்":"Reserve")}</button>}
    </article>)}
  </>;
}
