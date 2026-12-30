import { useEffect, useRef, useState, type ReactNode } from "react";
import { useArena } from "../../ArenaProvider";

export function Countdown({until}:{until:string}) {
  const {locale}=useArena();
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[]);
  const seconds=Math.max(0,Math.ceil((Date.parse(until)-now)/1000));
  return <time dateTime={until} className="rounded-xl bg-black/80 px-3 py-2 text-sm font-semibold text-white tabular-nums">
    ⏳ {seconds ? `${Math.floor(seconds/86400)}${locale==="ta"?" நாள்":"d"} ${[Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":")}` : locale==="ta"?"நேரம் முடிந்தது":"Time’s up"}
  </time>;
}
import type { StoryStyle } from "@/lib/story-features";

export function useStoryDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return dialog;
}

export const palette = {
  blue: ["#4263eb", "#e1eaff"], rose: ["#b92359", "#ffaccd"], mint: ["#08705c", "#80ffd2"],
  gold: ["#ad580c", "#ffdb6c"], white: ["#505666", "#ffffff"],
};
export const fontClasses = { bold: "font-display font-extrabold", classic: "font-serif italic", mono: "font-mono font-bold" };
const align = { top: "justify-start", center: "justify-center", bottom: "justify-end" };

export function StoryFrame({ style, text, media, video, children }: {
  style?: StoryStyle; text?: string; media?: boolean; video?: boolean; children?: ReactNode;
}) {
  const [background, color] = palette[style?.color ?? "blue"];
  const position = style?.position ?? (media ? "bottom" : "center");
  const icons = style?.stickers.join(" ");
  return <div className="relative size-full overflow-hidden rounded-xl text-white"
    style={{ background: media ? "#111215" : `linear-gradient(150deg,${background},#070915 94%)` }}>
    {children}
    <div className={`pointer-events-none absolute inset-0 flex flex-col items-center gap-3 p-4 text-center ${align[position]} ${video ? "pb-16" : ""}`}>
      {icons && <p className="text-4xl drop-shadow-lg">{icons}</p>}
      {style?.countdown && <div className="absolute inset-x-0 top-3 z-20 text-center pointer-events-none"><Countdown until={style.countdown}/></div>}
      {text && <p dir="auto" style={{ color }} className={`max-w-full overflow-auto rounded-xl px-3 py-2 leading-snug whitespace-pre-wrap wrap-anywhere
        ${media ? "bg-black/75" : "bg-black/35"} ${text.length > 100 ? "text-base" : "text-2xl"} ${fontClasses[style?.font ?? "bold"]}`}>
        {text}
      </p>}
    </div>
  </div>;
}
