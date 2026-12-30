import { MEDIA_LIMIT } from "./post-media";

// Original short loops, synthesized locally both for audition and final mix.
export const tracks = [
  {name:"First light",step:.24,notes:[62,69,73,76,74,0,69,66,59,66,71,0,73,69,66,0]},
  {name:"Sprint",step:.17,notes:[52,0,64,59,67,52,0,71,57,64,0,69,67,64,62,59]},
  {name:"After hours",step:.36,notes:[48,55,62,63,0,58,55,0,53,60,67,68,63,0,60,55]},
];
export const filters=["none","saturate(1.55) contrast(1.12)","sepia(.42) saturate(1.25)","grayscale(1) contrast(1.12)"];

export function music(ac:AudioContext,out:AudioNode,index:number,duration:number,volume:number) {
  const track=tracks[index];
  if(!track)return;
  const start=ac.currentTime;
  for(let i=0;i*track.step<duration;i++){
    const note=track.notes[i%track.notes.length];
    if(!note) continue;
    const t=start+i*track.step;
    const osc=ac.createOscillator(),gain=ac.createGain();
    osc.type=index===1?"triangle":"sine";
    osc.frequency.value=440*2**((note-69)/12);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.28*volume,t+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,t+track.step*1.9);
    osc.connect(gain).connect(out);
    osc.start(t);osc.stop(t+track.step*2);
  }
}

export interface Mix { filter:number; transition:number; track:number; volume:number; original:boolean }
export async function renderReel(files:File[],mix:Mix,progress:(n:number)=>void,signal:AbortSignal) {
  const mime=["video/webm;codecs=vp8,opus","video/mp4"].find(type=>MediaRecorder.isTypeSupported(type));
  if(!mime)throw Error();
  const ac=new AudioContext();
  const clips=files.map(file=>{
    const el=document.createElement("video");
    el.playsInline=true;el.preload="auto";el.src=URL.createObjectURL(file);
    return el;
  });
  let stream:MediaStream|undefined;
  try {
    await ac.resume();
    await Promise.all(clips.map(el=>new Promise<void>((resolve,reject)=>{
      el.onloadeddata=()=>resolve();el.onerror=reject;
      signal.addEventListener("abort",()=>reject(Error()),{once:true});
    })));
    const lengths=await Promise.all(clips.map(async(el,i)=>{
      if(Number.isFinite(el.duration))return el.duration;
      const {Input,BlobSource,WEBM,MP4}=await import("mediabunny");
      const input=new Input({source:new BlobSource(files[i]),formats:[WEBM,MP4]});
      try{return await input.computeDuration();}finally{input.dispose();}
    }));
    const seconds=lengths.reduce((n,length)=>n+length,0);
    if(!(seconds>.2&&seconds<=60)) throw Error("length");
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d")!;
    const scale=Math.min(1,960/Math.max(clips[0].videoWidth,clips[0].videoHeight));
    const w=canvas.width=Math.round(clips[0].videoWidth*scale/2)*2;
    const h=canvas.height=Math.round(clips[0].videoHeight*scale/2)*2;
    if(mix.filter&&!("filter" in ctx)) throw Error();
    stream=canvas.captureStream(30);
    const audio=ac.createMediaStreamDestination();
    if(mix.original) for(const el of clips) ac.createMediaElementSource(el).connect(audio);
    stream.addTrack(audio.stream.getAudioTracks()[0]);
    const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:Math.min(2500000,Math.floor(26e6/seconds)-96000),audioBitsPerSecond:96000});
    const chunks:Blob[]=[];
    recorder.ondataavailable=e=>chunks.push(e.data);
    const stopped=new Promise<void>(resolve=>{recorder.onstop=()=>resolve();});
    recorder.start();
    music(ac,audio,mix.track,seconds,mix.volume);
    let offset=0;
    for(const [index,el] of clips.entries()){
      const length=lengths[index];
      const fit=Math.min(w/el.videoWidth,h/el.videoHeight);
      await el.play();
      await new Promise<void>((resolve,reject)=>{
        let frame=0;
        const draw=()=>{
          if(signal.aborted||document.hidden||el.error){reject(Error());return;}
          const amount=Math.max(0,Math.min(1,Math.min(el.currentTime,length-el.currentTime)/Math.min(.4,length/3)));
          const size=fit*(mix.transition===2?1+.25*(1-amount):1);
          ctx.fillRect(0,0,w,h);
          ctx.save();
          ctx.filter=filters[mix.filter];
          if(mix.transition===1)ctx.globalAlpha=amount;
          ctx.drawImage(el,(w-el.videoWidth*size)/2,(h-el.videoHeight*size)/2,el.videoWidth*size,el.videoHeight*size);
          ctx.restore();
          progress(Math.round((offset+el.currentTime)*100/seconds));
          frame=requestAnimationFrame(draw);
        };
        el.onended=()=>{cancelAnimationFrame(frame);resolve();};
        signal.addEventListener("abort",()=>{cancelAnimationFrame(frame);reject(Error());},{once:true});
        draw();
      });
      offset+=length;
    }
    recorder.stop();await stopped;
    const type=mime.split(";")[0];
    const file=new File(chunks,`reel.${type.split("/")[1]}`,{type});
    if(!file.size||file.size>MEDIA_LIMIT)throw Error("length");
    // MediaRecorder WebM lacks a duration/cue table. Remux for seeking and cover selection.
    const { Input, BlobSource, Output, BufferTarget, WEBM, WebMOutputFormat, Conversion }=await import("mediabunny");
    if(type!=="video/webm")return file;
    const input=new Input({source:new BlobSource(file),formats:[WEBM]});
    try{
      const target=new BufferTarget();
      const output=new Output({target,format:new WebMOutputFormat()});
      const conversion=await Conversion.init({input,output});
      await conversion.execute();
      if(!target.buffer||target.buffer.byteLength>MEDIA_LIMIT)throw Error("length");
      return new File([target.buffer],file.name,{type});
    }finally{input.dispose();}
  }finally{
    stream?.getTracks().forEach(t=>t.stop());
    clips.forEach(el=>{el.pause();URL.revokeObjectURL(el.src);});
    await ac.close();
  }
}
