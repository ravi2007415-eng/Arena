import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { useArena } from "../ArenaProvider";

export function VoiceNote({attach}:{attach:(file:File)=>void}) {
  const {locale,showToast}=useArena(), ta=locale==="ta";
  const recorder=useRef<MediaRecorder|null>(null);
  const alive=useRef(true);
  const [recording,setRecording]=useState(false);
  useEffect(()=>{
    alive.current=true;
    return ()=>{
      alive.current=false;
      recorder.current?.stream.getTracks().forEach(t=>t.stop());
    };
  },[]);
  async function toggle() {
    if(recording){if(recorder.current?.state==="recording") recorder.current.stop();return;}
    setRecording(true);
    let stream:MediaStream|undefined;
    const failed=()=>showToast({title:ta?"குரல் பதிவைத் தொடங்க முடியவில்லை.":"Recording unavailable. Check microphone permissions.",variant:"error"});
    try {
      const mimeType=["audio/webm","audio/mp4"].find(type=>MediaRecorder.isTypeSupported(type));
      if(!mimeType) throw Error();
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!alive.current){stream.getTracks().forEach(t=>t.stop());return;}
      const rec=new MediaRecorder(stream,{mimeType,audioBitsPerSecond:64000});
      recorder.current=rec;
      const chunks:Blob[]=[];
      rec.ondataavailable=e=>{if(e.data.size) chunks.push(e.data);};
      rec.start();
      const timer=setTimeout(()=>{if(rec.state==="recording") rec.stop();},60000);
      rec.onstop=()=>{
        clearTimeout(timer);
        rec.stream.getTracks().forEach(t=>t.stop());
        if(!alive.current)return;
        setRecording(false);
        if(chunks.length) attach(new File(chunks,`voice.${mimeType.split("/")[1]}`,{type:mimeType}));
        else failed();
      };
    }catch{
      stream?.getTracks().forEach(t=>t.stop());
      if(alive.current){setRecording(false);failed();}
    }
  }
  return <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full bg-soft aria-pressed:text-danger"
    onClick={toggle} aria-pressed={recording} aria-label={recording?(ta?"பதிவை நிறுத்து":"Stop recording"):(ta?"குரல் பதிவு":"Record voice message")}>
    {recording?<Square size={18} fill="currentColor"/>:<Mic size={18}/>}</button>;
}
