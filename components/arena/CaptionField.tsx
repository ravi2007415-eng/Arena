"use client";

import { useRef, useState } from "react";
import { AtSign, Hash } from "lucide-react";
import { useArena } from "../ArenaProvider";
import { useResource, type Person } from "./community-client";

export function CaptionField({ value, onChange, tamil = false, sport }: {
  value: string; onChange: (value: string) => void; tamil?: boolean; sport: string;
}) {
  const { locale, t } = useArena();
  const ta = locale === "ta";
  const field = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const token = cursor === null ? "" : value.slice(0, cursor).match(/(?:^|\s)([@#][\p{L}\p{M}\d_.]{0,60})$/u)?.[1] ?? "";
  const { data } = useResource<{ data: Person[] }>(token.startsWith("@") && token.length >= 3
    ? `/api/users/search?q=${encodeURIComponent(token.slice(1))}` : "", 250);
  const suggestions = token.startsWith("#") ? [sport, "Arena", "MatchDay", "Highlights", "விளையாட்டு"]
    .map(tag => "#" + tag).filter(tag => tag.toLowerCase().startsWith(token.toLowerCase())) :
    (data?.data ?? []).filter(person => person.username).slice(0, 5).map(person => "@" + person.username);

  function insert(text: string, suggestion = false) {
    const input = field.current!;
    const start = suggestion && cursor !== null ? cursor - token.length : input.selectionStart;
    const end = suggestion && cursor !== null ? cursor : input.selectionEnd;
    const prefix = value.slice(0, start);
    const next = prefix + (prefix && !/\s$/.test(prefix) ? " " : "") + text + (suggestion ? " " : "");
    if ((next + value.slice(end)).length > 1000) return;
    onChange(next + value.slice(end));
    setCursor(next.length);
    input.focus();
    requestAnimationFrame(() => input.setSelectionRange(next.length, next.length));
  }
  return <div onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setCursor(null); }}>
    <label className="block text-sm font-medium">
      {t(tamil ? "social.fieldCaptionTa" : "social.fieldCaption")}
      <textarea ref={field} rows={tamil ? 2 : 3} maxLength={1000} value={value}
        onChange={e => { onChange(e.target.value); setCursor(e.target.selectionStart); }}
        onSelect={e => setCursor(e.currentTarget.selectionStart)}
        onKeyDown={e => { if (e.key === "Escape") setCursor(null); }}
        placeholder={t(tamil ? "social.placeholderCaptionTa" : "social.placeholderCaption")}
        className="mt-1.5 block w-full resize-y rounded-lg border border-line bg-background px-3 py-2 text-sm" />
    </label>
    {suggestions.length > 0 && <div className="arena-row py-1">
      {suggestions.map(text => <button type="button" key={text} className="arena-btn text-link"
        onMouseDown={e => e.preventDefault()} onClick={() => insert(text, true)}>{text}</button>)}
    </div>}
    <div className="flex flex-wrap items-center gap-x-3 text-xs font-semibold text-link">
      <button className="flex min-h-11 items-center gap-1" type="button" onClick={() => insert("@")}>
        <AtSign size={15} />{ta ? "குறிப்பிடு" : "Mention"}
      </button>
      <button className="flex min-h-11 items-center gap-1" type="button" onClick={() => insert("#")}>
        <Hash size={15} />{ta ? "ஹேஷ்டேக்" : "Hashtag"}
      </button>
      <span className="ml-auto font-normal text-muted tabular-nums">{value.length}/1000</span>
    </div>
  </div>;
}
