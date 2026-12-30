"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, Video } from "lucide-react";
import { useArena } from "../ArenaProvider";
import { write } from "./community-client";

type RoomState={session:string;token?:string;active?:boolean;video:boolean;offer?:string;guests?:{token:string;answer?:string}[]};
const stop=(stream?:MediaStream)=>stream?.getTracks().forEach(t=>t.stop());

async function describe(pc:RTCPeerConnection) {
  await pc.setLocalDescription();
  if(pc.iceGatheringState!=="complete") await new Promise<void>(resolve=>{
    const timer=setTimeout(resolve,4500);
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==="complete"){clearTimeout(timer);resolve();}};
  });
  return pc.localDescription?.sdp;
}

export function LiveRoom({id,broadcast=false,owner=false}:{id:string;broadcast?:boolean;owner?:boolean}) {
  const ta=useArena().locale==="ta";
  const [incoming,setIncoming]=useState<RoomState>();
  const [mode,setMode]=useState<"audio"|"video"|"join">();
  const [error,setError]=useState(false), [count,setCount]=useState(0), [muted,setMuted]=useState(false);
  const local=useRef<HTMLVideoElement>(null), remote=useRef<HTMLVideoElement>(null);
  const host=mode!=="join", watch=broadcast&&!host;
  useEffect(()=>{
    let disposed=false, timer=0;
    const peers=new Map<string,RTCPeerConnection>();
    let stream:MediaStream|undefined, room:RoomState|undefined;
    const send=(action:string,data:object={})=>write<RoomState>("/api/rooms",{id,broadcast,action,session:room?.session,token:room?.token,...data});
    function end(failed:boolean) {
      if (!disposed) {setMode(undefined);setIncoming(undefined);setError(failed);}
    }
    function peer(token:string) {
      const pc=new RTCPeerConnection();
      peers.set(token,pc);
      stream?.getTracks().forEach(t=>pc.addTrack(t,stream!));
      pc.ontrack=e=>{
        if(remote.current && !disposed) {
          remote.current.srcObject=e.streams[0];
          void remote.current.play().catch(()=>{});
        }
      };
      pc.onconnectionstatechange=()=>{
        if(disposed || !peers.has(token)) return;
        if(["failed","disconnected"].includes(pc.connectionState) && !(broadcast&&host)) end(true);
        setCount([...peers.values()].filter(p=>p.connectionState==="connected").length);
      };
      return pc;
    }
    async function tick() {
      try {
        if(!mode) {
          if(!owner && !document.hidden) {
            const result=await send("check");
            if(!disposed) setIncoming(result.active?result:undefined);
          }
        } else {
          const state=await send("sync");
          if(disposed) return;
          if (host) {
            const guests=state.guests??[];
            for(const [key,pc] of peers) if(!guests.some(g=>g.token===key)){
              peers.delete(key); pc.close();
              if(!broadcast) return end(false);
              setCount([...peers.values()].filter(p=>p.connectionState==="connected").length);
            }
            await Promise.all(guests.map(async g=>{
              try {
                const pc=peers.get(g.token);
                if(!pc) {
                  const sdp=await describe(peer(g.token));
                  if(!disposed) await send("offer",{token:g.token,sdp});
                } else if(g.answer&&!pc.remoteDescription) await pc.setRemoteDescription({type:"answer",sdp:g.answer});
              } catch(e) {
                // A viewer who left between sync and offer must not end the broadcast.
                if(!broadcast) throw e;
                const failed=peers.get(g.token);peers.delete(g.token);failed?.close();
              }
            }));
          } else if(state.offer&&!peers.size){
            const pc=peer("host");
            await pc.setRemoteDescription({type:"offer",sdp:state.offer});
            const sdp=await describe(pc);
            if(!disposed) await send("answer",{sdp});
          }
        }
      } catch(e) {
        if(mode) return end(!(e instanceof Error && e.message==="410"));
        if(!disposed) setIncoming(undefined);
      }
      if(!disposed) timer=window.setTimeout(tick,mode?1500:6000);
    }
    async function begin(){
      if(!mode) return tick();
      try{
        const video=host?mode==="video":!!incoming?.video;
        if(!watch) {
          stream=await navigator.mediaDevices.getUserMedia({audio:true,video});
          if(disposed) return stop(stream);
          if(local.current) local.current.srcObject=stream;
        }
        room=await send(host?"start":"join",{video});
        if(disposed){await send("leave");return;}
        if(!host&&room.video!==video) return end(true);
        await tick();
      }catch{end(true);}
    }
    if(!owner||mode) void begin();
    return ()=>{
      disposed=true; clearTimeout(timer);stop(stream);peers.forEach(pc=>pc.close());
      if(room) void send("leave").catch(()=>{});
    };
  },[id,broadcast,owner,mode,host,watch,incoming?.video]);
  function begin(next:typeof mode){setError(false);setCount(0);setMuted(false);setMode(next);}
  if(broadcast&&!owner&&!incoming&&!mode&&!error) return null;
  return <div className="shrink-0 space-y-1 border-b border-line px-2 py-1 text-xs">
    {mode&&<div className="relative overflow-hidden rounded-xl bg-black">
      <video ref={remote} playsInline autoPlay controls className={broadcast&&host?"hidden":"h-44 w-full"}/>
      <video ref={local} playsInline autoPlay muted className={watch||mode==="audio"?"hidden":broadcast?"h-44 w-full":"absolute right-2 top-2 h-16 w-20 rounded-lg object-cover"}/>
    </div>}
    <div className="arena-row justify-center">
      {mode?<><span role="status">{count?`${ta?"இணைக்கப்பட்டது":"Connected"} · ${count}`:broadcast&&host?(ta?"நேரலை":"Broadcasting"):(ta?"இணைக்கிறது…":"Connecting…")}</span>
        {!watch&&<button type="button" className="arena-btn" aria-label={ta?"ஒலிவாங்கி":"Mute microphone"} aria-pressed={muted} onClick={()=>{
          (local.current?.srcObject as MediaStream|null)?.getAudioTracks().forEach(t=>t.enabled=muted);setMuted(!muted);
        }}>{muted?<MicOff size={16}/>:<Mic size={16}/>}</button>}
        <button type="button" className="arena-btn text-danger" onClick={()=>begin(undefined)}><PhoneOff size={16}/>{ta?"முடி":"End"}</button></>
      :incoming?<button type="button" className="arena-btn bg-action text-white" onClick={()=>begin("join")}>
        {broadcast?(ta?"நேரலை காண்க":"Watch live"):incoming.video?(ta?"காணொளி அழைப்பை ஏற்க":"Answer video call"):(ta?"அழைப்பை ஏற்க":"Answer audio call")}</button>
      :(!broadcast||owner)&&<>
        {!broadcast&&<button type="button" className="arena-btn" onClick={()=>begin("audio")}><Phone size={15}/>{ta?"குரல் அழைப்பு":"Audio call"}</button>}
        <button type="button" className="arena-btn" onClick={()=>begin("video")}><Video size={15}/>{broadcast?(ta?"நேரலையைத் தொடங்கு":"Go live"):(ta?"காணொளி அழைப்பு":"Video call")}</button>
      </>}
    </div>
    {error&&<p role="alert" className="text-danger">{ta?"இணைக்க முடியவில்லை. அனுமதிகளையும் இணையத்தையும் சரிபார்க்கவும்.":"Couldn’t connect. Check device permissions and network."}</p>}
  </div>;
}
