"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Radio, Trophy } from "lucide-react";
import type { FeedPost, Locale } from "@/lib/arena-types";
import { DISTRICTS } from "@/lib/districts";
import { calendarFile, indiaDate, matchStart, monthCells, standings, type Bracket, type Fixture, type LiveScore, type Score } from "@/lib/sports";
import { useArena } from "../ArenaProvider";

export interface Match extends Pick<FeedPost, "id" | "title" | "date" | "time" | "sport" | "districtId" | "venue" | "tournament"> {
  live?: LiveScore; result?: Score; bracket?: Bracket; mine?: boolean; reminder?: boolean; watching?: boolean; canInteract?: boolean;
}
export interface Actions { send: (action: string, fields?: object) => Promise<void>; busy: boolean }

export function district(id: string | undefined, locale: Locale) {
  return DISTRICTS.find(d => d.id === id)?.name[locale] || id;
}
function location(m: Match, locale: Locale) {
  return [m.venue, district(m.districtId, locale)].filter(Boolean).join(", ");
}
function title(m: Match, locale: Locale) {
  return m.title[locale] || m.title.en;
}

export function ExportCalendar({ matches }: { matches: Match[] }) {
  const { locale } = useArena();
  const events = matches.filter(m => Number.isFinite(matchStart(m.date, m.time)));
  if (!events.length) return null;
  function download() {
    const ics = calendarFile(events.map(m => ({ ...m, title: title(m, locale), location: location(m, locale) })), Date.now());
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    link.download = "arena.ics";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  return <button className="arena-btn" onClick={download}><Download size={16}/>
    {locale === "ta" ? "நாட்காட்டியில் சேர்" : "Export calendar"} · {events.length}</button>;
}

export function Scoreboard({ score, live = false }: { score: Score; live?: boolean }) {
  const { locale } = useArena();
  const ta = locale === "ta";
  return <div className="space-y-2 rounded-xl bg-soft p-3 text-center wrap-anywhere" aria-live="polite">
    {live && <span className="arena-row justify-center font-bold text-danger"><Radio size={16}/>{ta ? "நேரலை" : "Live"}</span>}
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 font-bold">
      <span>{score.home}</span>{" "}<span className="text-xl tabular-nums">{score.a} – {score.b}</span>{" "}<span>{score.away}</span>
    </div>
    {!live && <div className="font-semibold text-link">{score.a === score.b ? (ta ? "சமநிலை" : "Draw") :
      `${ta ? "வெற்றி" : "Winner"} · ${score.a > score.b ? score.home : score.away}`}</div>}
    {score.mvp && <p className="font-medium">{ta ? "சிறந்த வீரர்" : "MVP"} · {score.mvp}</p>}
  </div>;
}

export function ScoreEditor({ score, fixture, finished, send, busy, version }: Actions &
  { score?: Score; fixture?: Fixture; finished?: boolean; version: number }) {
  const { locale, showToast } = useArena();
  const ta = locale === "ta";
  return <details className="border-t border-line">
    <summary className="cursor-pointer py-3 font-semibold">{finished ? (ta ? "முடிவைத் திருத்து" : "Edit result") :
      (ta ? "நேரலை / முடிவை வெளியிடு" : "Live score / Record result")}</summary>
    <form key={version} className="space-y-2" onSubmit={e => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
      if (!action) return;
      const a = Number(f.get("a")), b = Number(f.get("b"));
      if (action === "fixture" && a === b) {
        showToast({ title: ta ? "வெற்றியாளர் தேவை." : "Knockout games need a winner.", variant: "error" });
        return;
      }
      if (action === "fixture" && !confirm(ta ? "முடிவை உறுதி செய்து அடுத்த சுற்றுக்குச் செல்லவா?" : "Confirm this result? The winner advances and this game locks.")) return;
      void send(action, { home: f.get("home"), away: f.get("away"), a, b, mvp: f.get("mvp"), fixtureId: fixture?.id, scoreVersion: version });
    }}>
      {(["home", "away"] as const).map((name, i) => {
        const label = `${ta ? "அணி" : "Team"} ${i + 1}`;
        const points = i ? "b" : "a";
        return <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-2" key={name}>
          {fixture ? <strong>{fixture[name]}</strong> :
            <input className="arena-field" name={name} defaultValue={score?.[name]} aria-label={label} placeholder={label} required maxLength={60}/>}
          <input className="arena-field" name={points} defaultValue={score?.[points] ?? 0} type="number"
            aria-label={`${ta ? "புள்ளிகள்" : "Score"} ${i + 1}`} min={0} max={100000} required/>
        </div>;
      })}
      <label className="block">{ta ? "சிறந்த வீரர் (விருப்பம்)" : "MVP (optional, final result)"}
        <input className="arena-field" name="mvp" defaultValue={score?.mvp} maxLength={80}/></label>
      <div className="arena-row">
        {!finished && <button value="live" disabled={busy} className="arena-btn"><Radio size={16}/>{ta ? "நேரலை" : "Update live"}</button>}
        <button value={fixture ? "fixture" : "result"} disabled={busy} className="arena-btn bg-action text-white">{ta ? "முடிவைச் சேமி" : "Save score"}</button>
      </div>
    </form>
  </details>;
}

export function Rounds({ bracket, live, canScore, version, ...actions }: Actions &
  { bracket: Bracket; live?: LiveScore; canScore: boolean; version: number }) {
  const { locale } = useArena();
  const ta = locale === "ta";
  return <section className="space-y-3">
    <h3 className="font-bold">{ta ? "நாக் அவுட் சுற்றுகள்" : "Knockout bracket"}</h3>
    {bracket.map((games, i) => <div key={i} className="space-y-2">
      <h4 className="text-muted">{games.length === 1 ? (ta ? "இறுதிப் போட்டி" : "Final") : `${ta ? "சுற்று" : "Round"} ${i + 1}`}</h4>
      {games.map(f => <div key={f.id} className="rounded-xl border border-line p-2">
        {f.result ? <Scoreboard score={f.result}/> : f.bye ?
          <p>{f.home} · {ta ? "நேரடித் தகுதி" : "Bye"}</p> :
          <p className="py-2 text-center font-medium">{f.home || "…"} · {f.away || "…"}</p>}
        {canScore && f.home && f.away && !f.result && (!live || live.fixtureId === f.id) &&
          <ScoreEditor {...actions} version={version} fixture={f} score={live}/>}
      </div>)}
    </div>)}
  </section>;
}

export function Calendar({ matches, now, registered }: { matches: Match[]; now: number; registered: Set<string> }) {
  const { locale, t } = useArena();
  const ta = locale === "ta";
  const today = indiaDate(now);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState("");
  const [kind, setKind] = useState("all");
  const first = new Date(`${month}-01T00:00:00Z`);
  const dateFormat = new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
  const shift = (by: number) => {
    const next = new Date(first);
    next.setUTCMonth(first.getUTCMonth() + by);
    setMonth(next.toISOString().slice(0, 7));
    setDay("");
  };
  const filtered = matches.filter(m => kind === "all" || (kind === "live" && m.live) || (kind === "tournament" && m.tournament) ||
    (kind === "mine" && (m.mine || registered.has(m.id) || m.reminder || m.watching)) ||
    (kind === "upcoming" && !m.result && !m.live && matchStart(m.date, m.time) > now));
  const days = new Set(filtered.map(m => m.date));
  const shown = filtered.filter(m => day ? m.date === day : true).sort((a, b) => {
    function order(m: Match) {
      const ms = matchStart(m.date, m.time);
      if (m.live) return -Infinity;
      if (m.result || ms < now) return Number.MAX_SAFE_INTEGER - (ms || 0);
      return ms || Number.MAX_SAFE_INTEGER / 2;
    }
    return order(a) - order(b);
  });
  return <>
    <select className="arena-field" aria-label={ta ? "போட்டிகள்" : "Match filter"} value={kind} onChange={e => { setKind(e.target.value); setDay(""); }}>
      <option value="all">{ta ? "அனைத்துப் போட்டிகள்" : "All matches"}</option>
      <option value="upcoming">{ta ? "வரவிருப்பவை" : "Upcoming"}</option>
      <option value="live">{ta ? "நேரலை" : "Live now"}</option>
      <option value="tournament">{ta ? "தொடர்கள்" : "Tournaments"}</option>
      <option value="mine">{ta ? "என் அட்டவணை" : "My schedule"}</option>
    </select>
    <div className="arena-panel">
      <div className="flex items-center justify-between">
        <button className="arena-btn" aria-label={ta ? "முந்தைய மாதம்" : "Previous month"} onClick={() => shift(-1)}><ChevronLeft size={16}/></button>
        <h2 className="font-bold">{first.toLocaleDateString(locale, { year: "numeric", month: "long", timeZone: "UTC" })}</h2>
        <button className="arena-btn" aria-label={ta ? "அடுத்த மாதம்" : "Next month"} onClick={() => shift(1)}><ChevronRight size={16}/></button>
      </div>
      <div className="mt-3 grid grid-cols-7 text-center tabular-nums">
        {(ta ? ["ஞா", "தி", "செ", "பு", "வி", "வெ", "ச"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]).map(d =>
          <span className="pb-1 text-xs text-muted" key={d}>{d}</span>)}
        {monthCells(month).map((date, i) => date ? <button key={date} aria-pressed={date === day}
          aria-current={date === today ? "date" : undefined} aria-label={`${dateFormat.format(new Date(date))}${days.has(date) ? (ta ? ", போட்டி உண்டு" : ", match scheduled") : ""}`}
          className={`relative min-h-10 rounded-lg ${date === day ? "bg-action text-white" : date === today ? "bg-soft font-bold text-link" : ""}`}
          onClick={() => setDay(date === day ? "" : date)}>{Number(date.slice(8))}
          {days.has(date) && <span className="absolute bottom-0.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-current"/>}
        </button> : <span key={i}/>)}
      </div>
      <div className="arena-row mt-2 justify-between">
        <button className="min-h-11 font-semibold text-link" onClick={() => { setDay(""); setMonth(today.slice(0, 7)); }}>
          {day ? (ta ? "அனைத்து நாட்கள்" : "All dates") : (ta ? "இம்மாதம்" : "This month")}</button>
        <ExportCalendar matches={shown}/>
      </div>
    </div>
    <h2 className="font-bold" aria-live="polite">{day ? dateFormat.format(new Date(day)) : ta ? "அட்டவணை" : "Schedule"} · {shown.length} · IST</h2>
    {!shown.length && <p className="text-muted">{ta ? "போட்டிகள் இல்லை." : "No matches found."}</p>}
    {shown.map(m => <Link className="block space-y-2 border-b border-line pb-4 wrap-anywhere" href={`/${locale}/post/${m.id}#match`} key={m.id}>
      <div className="arena-row text-xs text-muted">
        <strong className="text-link">{t(`sports.${m.sport}`)}</strong>
        {m.tournament && <span>{ta ? "தொடர்" : "Tournament"}</span>}
        {Number.isFinite(matchStart(m.date, m.time)) && <span>{dateFormat.format(new Date(m.date!))} · {m.time || "09:00"}</span>}
      </div>
      <h3 className="text-base font-bold">{title(m, locale)} →</h3>
      {location(m, locale) && <p className="text-muted">{location(m, locale)}</p>}
      {m.live ? <Scoreboard live score={m.live}/> : m.result && <Scoreboard score={m.result}/>}
    </Link>)}
  </>;
}

export function Rankings({ matches }: { matches: Match[] }) {
  const { locale } = useArena();
  const ta = locale === "ta";
  const games = matches.flatMap(m => (m.bracket ? m.bracket.flat().map(f => f.result) : [m.result])
    .flatMap((result, i) => result ? [{ result, id: m.id, key: `${m.id}-${i}` }] : []));
  const table = standings(games.map(g => g.result));
  if (!games.length) return <p className="text-muted">{ta ? "முடிவுகள் இல்லை." : "No results yet."}</p>;
  return <>
    <p className="text-muted">{ta ? "வெற்றி 3 · சமநிலை 1 · தோல்வி 0 · புள்ளி வித்தியாசம்" : "Win 3 · Draw 1 · Loss 0 · Ties by score difference"}</p>
    <div className="space-y-1 tabular-nums">
      <p className="sr-only">{ta ? "அணி, புள்ளிகள், வெற்றி, சமநிலை, தோல்வி, புள்ளி வித்தியாசம்" : "Team, points, wins, draws, losses, score difference"}</p>
      {table.map((r, i) => <div className="arena-row border-b border-line py-2" key={r.name}>
        <span className="w-5 shrink-0 text-muted">{i + 1}</span>
        <strong className="min-w-0 flex-1 wrap-anywhere">{r.name}</strong>
        <b className="w-8 shrink-0 text-right">{r.points}</b>
        <span className="w-full shrink-0 pl-7 text-xs text-muted sm:w-auto sm:pl-0">
          {ta ? `வ ${r.wins} · ச ${r.draws} · தோ ${r.losses} · ${r.difference > 0 ? "+" : ""}${r.difference}` :
            `W ${r.wins} · D ${r.draws} · L ${r.losses} · ${r.difference > 0 ? "+" : ""}${r.difference}`}
        </span>
      </div>)}
    </div>
    <h2 className="arena-row text-lg font-bold"><Trophy size={18}/>{ta ? "முடிவுகள்" : "Results"}</h2>
    {games.map(g => <Link className="block" key={g.key} href={`/${locale}/post/${g.id}#match`}><Scoreboard score={g.result}/></Link>)}
  </>;
}
