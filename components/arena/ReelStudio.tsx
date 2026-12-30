import { useEffect, useRef, useState } from "react";
import { music, renderReel, tracks } from "@/lib/reel-studio";
import { useArena } from "../ArenaProvider";

export function ReelStudio({file,apply,busy}:{file:File;apply:(file:File)=>void;busy:(state:boolean)=>void}){
  const ta=useArena().locale==="ta";
  const [mix,set]=useState({filter:0,transition:0,track:-1,volume:.6,original:true});
  const [extra,add]=useState<File>();
  const [progress,report]=useState<number>();
  const [error,warn]=useState("");
  const player=useRef<AudioContext|null>(null), job=useRef<AbortController|null>(null);
  useEffect(()=>()=>{job.current?.abort();void player.current?.close();},[]);
  async function exportVideo(){
    const controller=job.current=new AbortController();
    const timer=setTimeout(()=>controller.abort(),90000);
    void player.current?.close();player.current=null;
    busy(true);report(0);warn("");
    try{
      const result=await renderReel(extra?[file,extra]:[file],mix,report,controller.signal);
      if(!controller.signal.aborted) apply(result);
    }catch(e){
      warn(e instanceof Error&&e.message==="length"?(ta?"60 வினாடிகள், 4 MiB வரை மட்டும்.":"Trim to 60 seconds and 4 MiB or less.") :
        (ta?"வீடியோவை உருவாக்க முடியவில்லை. இந்தப் பக்கத்திலேயே இருக்கவும்.":"Export failed. Use a supported browser and keep this tab visible."));
    }finally{clearTimeout(timer);busy(false);report(undefined);}
  }
  return <details className="rounded-xl border border-line p-3 text-sm">
    <summary className="cursor-pointer font-semibold">{ta?"இசை, வடிகட்டிகள், காட்சி மாற்றம்":"Music, filters & transitions"}</summary>
    <div className="mt-3 space-y-3">
      <label className="block">{ta?"இசை நூலகம்":"Music library"}
        <select className="arena-field" value={mix.track} onChange={e=>set({...mix,track:+e.target.value})}>
          <option value="-1">{ta?"இசை இல்லை":"No music"}</option>
          {tracks.map((t,i)=><option key={i} value={i}>{t.name}</option>)}
        </select></label>
      {mix.track>=0&&<div className="arena-row"><button className="arena-btn" type="button" onClick={()=>{
        void player.current?.close();
        const ac=player.current=new AudioContext();music(ac,ac.destination,mix.track,5,mix.volume);
      }}>{ta?"கேட்க":"Preview track"}</button>
        <input aria-label={ta?"இசை அளவு":"Music volume"} type="range" min="0" max="1" step=".05" value={mix.volume} onChange={e=>set({...mix,volume:+e.target.value})}/></div>}
      <label className="arena-row"><input type="checkbox" checked={mix.original} onChange={e=>set({...mix,original:e.target.checked})}/>{ta?"அசல் ஒலி":"Keep original sound"}</label>
      <div className="grid grid-cols-2 gap-2">{(["filter","transition"] as const).map(key=><label key={key}>
        {key==="filter"?(ta?"வடிகட்டி":"Filter"):(ta?"காட்சி மாற்றம்":"Transition")}
        <select aria-label={key==="filter"?(ta?"வடிகட்டி":"Filter"):(ta?"காட்சி மாற்றம்":"Transition")} className="arena-field" value={mix[key]} onChange={e=>set({...mix,[key]:+e.target.value})}>
          {(key==="filter"?ta?["அசல்","பிரகாசம்","வெம்மை","கருப்பு வெள்ளை"]:["Original","Vivid","Warm","Mono"]:
            ta?["நேரடி","மங்கல்","பெரிதாக்கு"]:["Cut","Fade","Zoom"]).map((v,i)=><option key={i} value={i}>{v}</option>)}
        </select></label>)}</div>
      <label className="block">{ta?"அடுத்த காட்சி (விருப்பம்)":"Append clip (optional)"}
        <input type="file" accept="video/mp4,video/webm" className="arena-field" onChange={e=>add(e.target.files?.[0])}/></label>
      <p className="text-xs text-muted">{ta?"60 வினாடிகள் வரை. உருவாக்கும் போது இங்கேயே இருக்கவும்.":"Up to 60 seconds. Keep this tab visible during export."}</p>
      <button className="arena-btn" type="button" disabled={progress!==undefined} onClick={exportVideo}>{ta?"மாற்றங்களைப் பயன்படுத்து":"Apply video edits"} {progress!==undefined&&`${progress}%`}</button>
      {error&&<p role="alert" className="text-danger">{error}</p>}
    </div>
  </details>;
}
