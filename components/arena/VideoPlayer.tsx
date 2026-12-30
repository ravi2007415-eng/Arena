"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Captions, Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { parseCaptions } from "@/lib/captions";
import { pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import { write } from "./community-client";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const control = "grid size-11 place-items-center rounded-full bg-black/55 text-sm font-semibold text-white";

export function VideoPlayer({ post, reel, covered, like }: {
  post: FeedPost; reel: boolean; covered: boolean; like: () => void;
}) {
  const { locale, currentUser, t, showToast } = useArena();
  const ta = locale === "ta";
  const video = useRef<HTMLVideoElement>(null);
  const counted = useRef(false), manuallyPaused = useRef(false);
  const [views, setViews] = useState(post.views ?? 0);
  const [near, setNear] = useState(false), [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false), [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(reel), [speed, setSpeed] = useState(1);
  const [speedsOpen, setSpeedsOpen] = useState(false);
  const [progress, setProgress] = useState(0), [duration, setDuration] = useState(0);
  const [cc, setCc] = useState(true);
  const cues = useMemo(() => parseCaptions(post.subtitles ?? "") ?? [], [post.subtitles]);
  const cue = cues.findLast(item => item.start <= progress);
  const hold = useRef<number | undefined>(undefined), tap = useRef<number | undefined>(undefined);
  const held = useRef(false), resume = useRef(false);
  const title = pickLocalized(post.title, locale);
  useEffect(() => {
    const el = video.current!;
    const root = el.closest("[data-reels]");
    const saveData = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection?.saveData;
    const nearby = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting),
      { root, rootMargin: saveData ? "0px" : root ? `${Math.round(root.clientHeight * .85)}px 0px` : "300px 0px" });
    const active = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= .55), { threshold: [0, .55] });
    nearby.observe(el);
    active.observe(el);
    return () => {
      nearby.disconnect(); active.disconnect();
      window.clearTimeout(hold.current); window.clearTimeout(tap.current);
      el.pause();
    };
  }, []);

  useEffect(() => {
    const el = video.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (!near || !visible || covered || document.hidden || held.current) el.pause();
      else if (reel && !manuallyPaused.current && !motion.matches) void el.play().catch(() => {});
    };
    const changeMotion = () => motion.matches ? el.pause() : sync();
    sync();
    motion.addEventListener("change", changeMotion);
    document.addEventListener("visibilitychange", sync);
    return () => {
      motion.removeEventListener("change", changeMotion);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [near, visible, covered, reel]);

  const toggle = () => {
    const el = video.current!;
    manuallyPaused.current = !el.paused;
    if (!el.paused) el.pause();
    else void el.play().catch(() => showToast({ title: t("common.tryAgain"), variant: "error" }));
  };
  const release = () => {
    window.clearTimeout(hold.current);
    if (held.current && resume.current && visible && !covered && !document.hidden) {
      void video.current?.play().catch(() => {});
    }
    resume.current = false;
  };
  const fullScreen = async () => {
    const el = video.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitEnterFullscreen) el.webkitEnterFullscreen();
      else throw Error();
    } catch { showToast({ title: t("common.tryAgain"), variant: "error" }); }
  };
  return <div className="absolute inset-0 bg-black text-white">
    <video ref={video} src={near ? post.mediaUrl : undefined} playsInline controls={!reel}
      className="size-full object-contain" loop={reel} muted={muted} aria-label={title}
      preload={visible ? "auto" : "metadata"}
      onLoadedMetadata={e => {
        const el = e.currentTarget;
        el.playbackRate = speed;
        if (Number.isFinite(el.duration)) setDuration(el.duration);
      }}
      onVolumeChange={e=>setMuted(e.currentTarget.muted)}
      onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
      onTimeUpdate={e=>{
        const time = e.currentTarget.currentTime;
        if (reel || cues.length) setProgress(time);
        if (counted.current || !currentUser || !visible || time < .5 || !post.approved || post.archived || post.isDraft || post.scheduled) return;
        counted.current = true;
        void write<{views:number}>(`/api/posts/${post.id}`,{}).then(r=>setViews(r.views)).catch(()=>undefined);
      }}
      onError={e=>{ if (e.currentTarget.hasAttribute("src")) setFailed(true); }}
      onCanPlay={()=>setFailed(false)} />
    {reel && <>
      <button className="absolute inset-0 grid size-full touch-pan-y place-items-center select-none"
        aria-label={playing ? (ta?"இடைநிறுத்து":"Pause") : (ta?"இயக்கு":"Play")}
        onContextMenu={e=>e.preventDefault()}
        onPointerDown={e=>{
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current = false;
          hold.current = window.setTimeout(()=>{
            held.current = true;
            resume.current = !video.current?.paused;
            video.current?.pause();
          },320);
        }}
        onPointerUp={release} onPointerCancel={release}
        onClick={e=>{
          if (speedsOpen) { setSpeedsOpen(false); return; }
          if (!e.detail) { toggle(); return; }
          if (held.current) { held.current=false; return; }
          if (tap.current !== undefined) {
            window.clearTimeout(tap.current); tap.current=undefined; like();
          } else tap.current=window.setTimeout(()=>{ tap.current=undefined; if(visible) toggle(); },260);
        }}>
        {!playing && <span className="rounded-full bg-black/60 p-4"><Play fill="currentColor" /></span>}
      </button>
      <div className="absolute inset-x-2 top-2 flex items-center gap-1">
        <span className="mr-auto truncate rounded-full bg-black/65 px-2 py-1 text-xs">{views} {ta?"பார்வைகள்":"views"}</span>
        {!!cues.length && <button className={control} aria-label={ta?"வசனங்கள்":"Captions"} aria-pressed={cc} onClick={()=>setCc(!cc)}><Captions className={cc?"":"opacity-50"}/></button>}
        <div className="relative" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)) setSpeedsOpen(false);}}>
          <button className={control} aria-label={ta?"இயக்க வேகம்":"Playback speed"} aria-expanded={speedsOpen}
            onClick={()=>setSpeedsOpen(!speedsOpen)}>{speed}×</button>
          {speedsOpen && <div className="absolute right-0 top-12 z-10 rounded-2xl bg-black/90 p-1">
            {[.5,1,1.25,1.5,2].map(rate=><button key={rate} className="block min-h-11 w-20 rounded-xl text-sm aria-pressed:bg-action"
              aria-pressed={rate===speed} onClick={()=>{video.current!.playbackRate=rate;setSpeed(rate);setSpeedsOpen(false);}}>{rate}×</button>)}
          </div>}
        </div>
        <button aria-label={muted?(ta?"ஒலியை இயக்கு":"Unmute"):(ta?"ஒலியை நிறுத்து":"Mute")} className={control} onClick={()=>setMuted(!muted)}>{muted?<VolumeX/>:<Volume2/>}</button>
        <button className={control} aria-label={ta?"முழுத்திரை":"Full screen"} onClick={fullScreen}><Maximize size={21}/></button>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-linear-to-t from-black/90 to-transparent px-1 pr-3">
        <button className="grid size-11 shrink-0 place-items-center" onClick={toggle} aria-label={ta?"இயக்கு அல்லது நிறுத்து":"Toggle playback"}>{playing?<Pause size={18}/>:<Play size={18}/>}</button>
        <input type="range" aria-label={ta?"வீடியோ நேரம்":"Seek video"} className="h-10 min-w-0 flex-1 accent-white" step=".05"
          min={0} max={duration || 1} value={Math.min(progress,duration)} disabled={!duration}
          aria-valuetext={`${clock(progress)} / ${clock(duration)}`} onChange={e=>{video.current!.currentTime=e.target.valueAsNumber;setProgress(e.target.valueAsNumber);}}/>
        <span className="ml-1 text-xs tabular-nums">{clock(progress)} / {clock(duration)}</span>
      </div>
    </>}
    {cc && cue && <p className={`pointer-events-none absolute inset-x-4 text-center text-sm wrap-anywhere ${reel?"bottom-[32%]":"bottom-14"}`}>
      <span className="box-decoration-clone bg-black/85 px-2 py-1 leading-7">{cue.text}</span>
    </p>}
    {failed && <div className="absolute inset-0 grid place-content-center gap-3 bg-black px-4 text-center">
      <p role="alert">{ta ? "வீடியோவை இயக்க முடியவில்லை." : "This video could not be played."}</p>
      <button className="arena-btn bg-white text-black" onClick={()=>{setFailed(false);video.current?.load();}}>{t("common.tryAgain")}</button>
    </div>}
  </div>;
}
