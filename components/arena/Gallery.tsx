"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize, X } from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";

const control = "absolute grid size-11 place-items-center rounded-full bg-black/55 text-white hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-white";

export function Gallery({ post }: { post: FeedPost }) {
  const { locale } = useArena();
  const ta = locale === "ta";
  const slides = post.gallery ?? [];
  const title = pickLocalized(post.title, locale);
  const strip = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const slide = slides[active];
  if (!slide) return null;

  function go(index: number) {
    if (!strip.current || !slides[index]) return;
    strip.current.scrollTo({
      left: index * strip.current.clientWidth,
      behavior: expanded || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
    if (expanded) setActive(index);
  }
  function arrow(key: string) {
    if (key === "ArrowLeft") go(active - 1);
    if (key === "ArrowRight") go(active + 1);
    if (key === "Home") go(0);
    if (key === "End") go(slides.length - 1);
    return ["ArrowLeft", "ArrowRight", "Home", "End"].includes(key);
  }
  const controls = <>
    <span aria-live="polite" aria-atomic="true" className="pointer-events-none absolute top-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white tabular-nums">
      {active + 1} / {slides.length}
    </span>
    <button type="button" className={`${control} top-1/2 left-1 -translate-y-1/2 disabled:invisible`}
      aria-label={ta ? "முந்தைய படம்" : "Previous photo"} disabled={!active} onClick={() => go(active - 1)}><ChevronLeft /></button>
    <button type="button" className={`${control} top-1/2 right-1 -translate-y-1/2 disabled:invisible`}
      aria-label={ta ? "அடுத்த படம்" : "Next photo"} disabled={active === slides.length - 1} onClick={() => go(active + 1)}><ChevronRight /></button>
  </>;
  const render = (index: number, zoom = false) => {
    const item = slides[index];
    const alt = item.alt || `${title} · ${index + 1}`;
    if (failed.includes(item.url)) return <span role="status" className="p-12 text-center text-sm text-white">
      {ta ? "படம் கிடைக்கவில்லை" : "Photo unavailable"} · {alt}
    </span>;
    const style = "h-full w-full object-contain";
    if (item.kind === "video") return <video className={style} aria-label={alt} playsInline controls
      src={item.url} preload="metadata" onPlay={event => { if (index !== active) event.currentTarget.pause(); }} />;
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.url} alt={alt} className={style} loading={zoom ? "eager" : "lazy"} draggable={false}
      onError={() => setFailed(items => [...items, item.url])} />;
  };

  return <div role="group" aria-label={title} aria-roledescription={ta ? "படத்தொகுப்பு" : "Carousel"}
    onKeyDown={event => { if (event.target instanceof HTMLVideoElement) return; if (arrow(event.key)) event.preventDefault(); }}>
    <div className="relative bg-black">
      <div className="no-scrollbar flex aspect-square max-h-[72svh] w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        ref={strip} tabIndex={0} aria-label={ta ? "படங்கள்" : "Photos"}
        onScroll={event => {
          const el = event.currentTarget;
          if (!el.clientWidth) return;
          const next = Math.min(slides.length - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth)));
          if (next !== active) {
            el.querySelectorAll("video").forEach(video => video.pause());
            setActive(next);
          }
        }}>
        {slides.map((item, index) => <div key={item.url} aria-hidden={index !== active}
          className="flex h-full w-full shrink-0 snap-center snap-always items-center justify-center">{render(index)}</div>)}
      </div>
      {controls}
      <button type="button" className={`${control} top-1 right-1`} aria-label={ta ? "பெரிதாக்கு" : "Enlarge photo"}
        onClick={() => { setExpanded(true); dialog.current?.showModal(); }}><Maximize size={18} /></button>
    </div>
    <div className="flex justify-center">
      {slides.map((item, index) => <button key={item.url} type="button" className="grid size-8 place-items-center"
        aria-label={`${ta ? "படம்" : "Photo"} ${index + 1}`} aria-current={index === active} onClick={() => go(index)}>
        <span className={`h-1.5 rounded-full motion-safe:transition-all ${index === active ? "w-4 bg-link" : "w-1.5 bg-muted/50"}`} />
      </button>)}
    </div>
    <dialog ref={dialog} onClose={() => setExpanded(false)} aria-label={title}
      className="m-auto h-dvh max-h-none w-screen max-w-none bg-black text-white backdrop:bg-black">
      {expanded && <div className="relative grid h-full place-items-center overflow-hidden"
        onTouchStart={event => { event.currentTarget.dataset.x = String(event.touches[0].clientX); }}
        onTouchEnd={event => {
          const dx = event.changedTouches[0].clientX - Number(event.currentTarget.dataset.x);
          if (Math.abs(dx) > 60) go(active + (dx < 0 ? 1 : -1));
        }}>
        <button type="button" className={`${control} top-2 right-2 z-10`} aria-label={ta ? "மூடு" : "Close"}
          onClick={() => dialog.current?.close()}><X /></button>
        <div className="flex h-dvh w-full items-center justify-center">{render(active, true)}</div>
        {controls}
      </div>}
    </dialog>
  </div>;
}
