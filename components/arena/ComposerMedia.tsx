"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ArrowLeft, ArrowRight, Camera, ImagePlus, RotateCw, Scissors, Trash2 } from "lucide-react";
import { ALT_LIMIT, MAX_PHOTOS, MEDIA_LIMIT, MEDIA_TYPES } from "@/lib/post-media";
import { exportClip, original, renderPhoto, type ComposerItem, type PhotoEdit } from "@/lib/composer-media";
import { parseCaptions } from "@/lib/captions";
import { useArena } from "../ArenaProvider";
import { ReelStudio } from "./ReelStudio";

function Preview({ file, alt, thumbnail = false }: { file: File; alt: string; thumbnail?: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    ref.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} alt={alt} className={thumbnail ? "size-14 rounded-lg object-cover" : "max-h-80 w-full object-contain"} />;
}

const size = (bytes: number) => `${(bytes / 1048576).toFixed(2)} MiB`;

export function ComposerMedia({ items, onChange, optional, setBusy, setBlocked }: {
  items: ComposerItem[]; onChange: (items: ComposerItem[]) => void; optional: boolean;
  setBusy: (value: boolean) => void; setBlocked: (value: boolean) => void;
}) {
  const { t, locale } = useArena();
  const ta = locale === "ta";
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0), [end, setEnd] = useState(0);
  const player = useRef<HTMLVideoElement>(null);
  const active = Math.min(index, items.length - 1);
  const item = items[active], photo = item?.photo, video = item?.video;
  const clip = video && item.file;
  const total = items.reduce((sum, item) => sum + item.file.size, 0);
  const large = total > MEDIA_LIMIT;
  const trimmed = start > 0 || end !== duration;
  const preparing = ta ? "தயாராகிறது…" : "Preparing…";
  const unsupported = ta ? "கோப்பைத் திறக்க முடியவில்லை. வேறு கோப்பைத் தேர்வு செய்யவும்." : "This file can’t be previewed. Choose another file.";
  const limit = ta ? "6 படங்கள் அல்லது ஒரு வீடியோ மட்டும்." : "Choose up to 6 photos or one video.";

  useEffect(() => {
    if (!clip || !player.current) return;
    const url = URL.createObjectURL(clip);
    player.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [clip]);

  function replace(change: Partial<ComposerItem>) {
    onChange(items.map((entry, i) => i === active ? { ...entry, ...change } : entry));
  }
  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;
    const count = items.length + files.length;
    if (count > MAX_PHOTOS || (count > 1 && (video || files.some(f => f.type.startsWith("video/"))))) {
      setError(limit);
      return;
    }
    if (files.some(f => !MEDIA_TYPES.includes(f.type) || !f.size ||
      f.size > (f.type.startsWith("video/") ? 64 : 20) * 1048576)) {
      setError(ta ? "படம் 20 MiB, வீடியோ 64 MiB வரை. கோப்பு வகையைச் சரிபார்க்கவும்." : "Check the file type and size. Select photos up to 20 MiB each or video up to 64 MiB.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const added: ComposerItem[] = [];
      for (const file of files) {
        setProgress(`${preparing} ${added.length + 1}/${files.length}`);
        if (file.type.startsWith("video/")) {
          setBlocked(true);
          added.push({ file, alt: "", video: { coverTime: 0, subtitles: "" } });
        } else {
          const source = await renderPhoto(file, original);
          added.push({ file: source, alt: "", photo: { source, edit: original } });
        }
      }
      setIndex(items.length);
      onChange([...items, ...added]);
    } catch { setError(unsupported); }
    finally { setBusy(false); setProgress(""); }
  }
  async function editPhoto(change: Partial<PhotoEdit>) {
    if (!photo) return;
    setBusy(true);
    setProgress(preparing);
    setError("");
    try {
      const edit = { ...photo.edit, ...change };
      const reset = !edit.rotation && edit.ratio === "original" && edit.filter === "original";
      const file = reset ? photo.source : await renderPhoto(photo.source, edit);
      replace({ file, photo: { ...photo, edit } });
    } catch { setError(unsupported); }
    finally { setBusy(false); setProgress(""); }
  }
  function move(offset: number) {
    const next = [...items];
    next.splice(active, 1);
    next.splice(active + offset, 0, item);
    onChange(next);
    setIndex(active + offset);
  }
  function seek(seconds: number) {
    if (player.current) { player.current.pause(); player.current.currentTime = seconds; }
  }
  function range(from: number, to: number) {
    setStart(from);
    setEnd(to);
    setBlocked(from > 0 || to !== duration || large);
    setError("");
  }
  async function trim() {
    if (!video) return;
    setBusy(true);
    setProgress(preparing);
    setError("");
    try {
      const file = await exportClip(item.file, start, end, percent => setProgress(`${preparing} ${percent}%`));
      setBlocked(true);
      replace({ file, video: { ...video, coverTime: Math.max(0, Math.min(end - start, video.coverTime - start)) } });
    } catch (e) {
      setError(e instanceof Error && e.message === "size" ?
        (ta ? "மேலும் குறுகிய பகுதியைத் தேர்ந்தெடுக்கவும்." : "Still over 4 MiB. Select a shorter clip.") :
        (ta ? "இந்த உலாவியில் வீடியோவை வெட்ட முடியவில்லை. வேறு வீடியோவை முயலவும்." : "This browser couldn’t export the clip. Reset the trim or choose a smaller video."));
    } finally { setBusy(false); setProgress(""); }
  }
  return <div className="space-y-3">
    {item && <>
      <div className="overflow-hidden rounded-xl bg-black">
        {video ? <video ref={player} playsInline controls preload="metadata" className="max-h-80 w-full"
          aria-label={item.alt || (ta ? "முன்னோட்டம்" : "Video preview")}
          onError={() => { setBlocked(true); setError(unsupported); }}
          onLoadedMetadata={event => {
            const el = event.currentTarget;
            if (!el.videoWidth || !el.videoHeight) { setBlocked(true); setError(unsupported); return; }
            const seconds = Number.isFinite(el.duration) ? el.duration : 0;
            setStart(0); setEnd(seconds); setDuration(seconds); setBlocked(large);
            if (video.coverTime && seconds) el.currentTime = Math.min(video.coverTime, seconds);
          }}
          onPlay={e => { if (trimmed && (e.currentTarget.currentTime < start || e.currentTarget.currentTime >= end)) e.currentTarget.currentTime = start; }}
          onTimeUpdate={e => { if (trimmed && e.currentTarget.currentTime >= end) e.currentTarget.pause(); }} />
          : <Preview file={item.file} alt={item.alt} />}
      </div>
      {items.length > 1 && <div className="no-scrollbar flex gap-2 overflow-x-auto p-1">
        {items.map((entry, i) => <button key={i} type="button" onClick={() => setIndex(i)}
          aria-label={`${ta ? "படம்" : "Photo"} ${i + 1}`} aria-pressed={active === i}
          className="relative shrink-0 rounded-lg aria-pressed:ring-2 aria-pressed:ring-link aria-pressed:ring-offset-2">
          <Preview thumbnail file={entry.file} alt="" />
          <span className="absolute bottom-0 left-0 rounded-md bg-black/75 px-1.5 text-xs text-white">{i + 1}</span>
        </button>)}
      </div>}
      <div className="arena-row text-xs">
        {items.length > 1 && <>
          <button className="arena-btn" type="button" disabled={!active} aria-label={ta ? "முன் நகர்த்து" : "Move earlier"} onClick={() => move(-1)}><ArrowLeft size={16} /></button>
          <button className="arena-btn" type="button" disabled={active === items.length - 1} aria-label={ta ? "பின் நகர்த்து" : "Move later"} onClick={() => move(1)}><ArrowRight size={16} /></button>
        </>}
        <span className="text-muted">{size(total)} / 4 MiB</span>
        <button type="button" className="ml-auto flex min-h-11 items-center gap-1 font-semibold text-danger"
          onClick={() => { onChange(items.filter((_, i) => i !== active)); setIndex(Math.max(0, active - 1)); setError(""); setBlocked(false); }}>
          <Trash2 size={15} />{ta ? "நீக்கு" : "Remove"}
        </button>
      </div>
      {photo && <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
        <label>{ta ? "மையத்தில் செதுக்கு" : "Center crop"}
          <select className="arena-field" value={photo.edit.ratio} onChange={e => editPhoto({ ratio: e.target.value as PhotoEdit["ratio"] })}>
            <option value="original">{ta ? "அசல்" : "Original"}</option>
            <option>1:1</option><option>4:5</option><option>16:9</option>
          </select>
        </label>
        <label>{ta ? "வடிகட்டி" : "Filter"}
          <select className="arena-field" value={photo.edit.filter} onChange={e => editPhoto({ filter: e.target.value as PhotoEdit["filter"] })}>
            <option value="original">{ta ? "அசல்" : "Original"}</option>
            <option value="vivid">{ta ? "பிரகாசம்" : "Vivid"}</option>
            <option value="warm">{ta ? "வெம்மை" : "Warm"}</option>
            <option value="mono">{ta ? "கருப்பு வெள்ளை" : "Mono"}</option>
          </select>
        </label>
        <button type="button" className="arena-btn" onClick={() => editPhoto({ rotation: (photo.edit.rotation + 90) % 360 })}>
          <RotateCw size={16} />{ta ? "சுழற்று" : "Rotate"}
        </button>
        <button type="button" className="arena-btn" onClick={() => editPhoto(original)}>{ta ? "மீட்டமை" : "Reset edits"}</button>
      </div>}
      {video && <>
        {!trimmed && <ReelStudio key={item.file.lastModified} file={item.file} busy={setBusy} apply={file=>{
          setBlocked(true); replace({file,video:{...video,coverTime:0}});
        }}/>}
        {large && <p role="status" className="text-sm text-danger">{ta ? "4 MiB வரை குறைக்கவும். பெரிய வீடியோ சாதனத்தில் சேமிக்கப்படாது." : "Trim or compress to 4 MiB. Oversized video won’t be autosaved."}</p>}
        {duration > .2 && <div className="space-y-2 rounded-xl bg-soft p-3 text-sm">
          <label className="block">{ta ? "அட்டைப் படம்" : "Cover frame"} · {video.coverTime.toFixed(1)}s
            <input className="block h-9 w-full accent-action" type="range" min={0} max={Math.max(0, duration - .05)} step=".1"
              value={video.coverTime} onChange={e => { const coverTime = +e.target.value; seek(coverTime); replace({ video: { ...video, coverTime } }); }} />
          </label>
          <details open={large || undefined}>
            <summary className="min-h-10 py-2 font-semibold">{ta ? "வீடியோவை வெட்டு" : "Trim video"} · {start.toFixed(1)}–{end.toFixed(1)}s</summary>
            <label>{ta ? "தொடக்கம்" : "Start"}<input className="block h-10 w-full accent-action" type="range"
              min={0} max={Math.max(0, end - .2)} step=".1" value={start} onChange={e => { range(+e.target.value, end); seek(+e.target.value); }} /></label>
            <label>{ta ? "முடிவு" : "End"}<input className="block h-10 w-full accent-action" type="range"
              min={start + .2} max={duration} step=".1" value={end} onChange={e => { range(start, +e.target.value); seek(+e.target.value); }} /></label>
            <div className="arena-row">
              <button type="button" disabled={!trimmed && !large} className="arena-btn" onClick={trim}>
                <Scissors size={16} />{large ? (ta ? "சுருக்கு" : "Compress clip") : (ta ? "வெட்டு" : "Apply trim")}
              </button>
              <button type="button" className="arena-btn" onClick={() => { range(0, duration); seek(0); }}>{ta ? "மீட்டமை" : "Reset trim"}</button>
            </div>
          </details>
          {trimmed && <p className="text-xs">{ta ? "பகிரும் முன் வெட்டி, வசன நேரத்தைச் சரிபார்க்கவும்." : "Apply the trim before sharing, then check caption times."}</p>}
        </div>}
        <label className="block text-sm font-medium">{ta ? "வீடியோ வசனங்கள்" : "Video captions"}
          <textarea className="arena-field" rows={2} maxLength={4000} value={video.subtitles}
            placeholder={ta ? "00:00 போட்டி தொடங்குகிறது" : "00:00 Kickoff"}
            onChange={e => replace({ video: { ...video, subtitles: e.target.value } })} />
          <span className={`text-xs ${parseCaptions(video.subtitles) ? "text-muted" : "text-danger"}`}>
            {ta ? "ஒற்றை வரி அல்லது ஒவ்வொரு வரியிலும் நிமிடம்:வினாடி மற்றும் வசனம் (180 எழுத்துகள்)." : "One caption, or start each line with mm:ss in order. Up to 180 characters per cue."}
          </span>
        </label>
      </>}
      <label className="block text-sm font-medium">{ta ? "மாற்று உரை" : "Alt text"} {items.length > 1 && `· ${active + 1}/${items.length}`}
        <input className="arena-field" maxLength={ALT_LIMIT} value={item.alt} onChange={e => replace({ alt: e.target.value })}
          placeholder={ta ? "காட்சியை விவரிக்கவும்" : "Describe what’s happening"} />
      </label>
    </>}
    {!video && items.length < MAX_PHOTOS && <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
      <label className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-soft p-3 text-center text-sm font-semibold focus-within:ring-2 focus-within:ring-link ${item ? "min-h-16" : "min-h-32"}`}>
        <ImagePlus size={item ? 20 : 28} strokeWidth={1.6} className="text-link" />
        {item ? (ta ? "மேலும் படங்கள்" : "Add photos") : (ta ? "படம் அல்லது வீடியோ சேர்க்கவும்" : "Add a photo or video")}
        {!item && optional && <span className="text-xs font-normal text-muted">{ta ? "விருப்பம்" : "Optional"}</span>}
        <input type="file" multiple accept={MEDIA_TYPES.filter(type => !item || type.startsWith("image/")).join(",")} className="sr-only" onChange={pick} />
      </label>
      <label className="flex max-w-25 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-line px-3 text-xs font-semibold focus-within:ring-2 focus-within:ring-link">
        <Camera size={22} strokeWidth={1.6} />{ta ? "கேமரா" : "Camera"}
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} />
      </label>
    </div>}
    {progress && <div role="status" className="text-sm text-link">{progress}</div>}
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <div className="space-y-1 text-xs text-muted">
      <p>{t("social.mediaHint")}</p>
      {!item && <p>{limit} {ta ? "படங்கள் தானாகச் சுருக்கப்படும்." : "Photos are compressed automatically."}</p>}
      {!photo && <p>{ta ? "அங்கீகரிக்கப்பட்ட வீடியோக்கள் ரீல்ஸிலும் தோன்றும்." : "Approved videos also appear in Reels."}</p>}
    </div>
  </div>;
}
