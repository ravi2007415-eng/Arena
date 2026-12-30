"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CalendarDays, MapPin, Radio, Trophy, Users } from "lucide-react";
import type { FeedPost } from "@/lib/arena-types";
import { DISTRICTS } from "@/lib/districts";
import { SPORT_IDS } from "@/lib/sport-themes";
import { matchStart, type Bracket, type LiveScore, type Score } from "@/lib/sports";
import { useArena } from "../ArenaProvider";
import { PersonLink } from "./People";
import { LiveRoom } from "./LiveRoom";
import { ScoreCards } from "./ScoreCards";
import { SportsDirectory } from "./SportsDirectory";
import { useSearchParams } from "next/navigation";
import { type Person, useAction, useResource, write } from "./community-client";
import { Calendar, Rankings, Rounds, ScoreEditor, Scoreboard, type Match } from "./SportsWidgets";

interface Team {
  id: string; name: string; sport: string; size: number; mine: boolean; joined: boolean; requested: boolean;
  bio?: string; districtId?: string; captain?: Person; canApply?: boolean; members?: Person[]; requests?: Person[];
}

interface Entry {
  testPaidINR?:number;
  userId: string; postId: string; teamId: string; player?: Person; team?: string; status: string;
}

interface League {
  teams: Team[];
  entries: Entry[];
  matches: Match[];
  results: { id: string; sport: string; result: Score }[];
  reminder: boolean;
  watching?: boolean;
  live?: LiveScore | null;
  bracket?: Bracket | null;
  scoreVersion?: number;
  canScore?: boolean;
  now: number;
}

function useSports(postId?: string) {
  const { currentUser } = useArena();
  const { data, refresh, error, loading } = useResource<League>(
    currentUser ? `/api/sports${postId ? `?postId=${encodeURIComponent(postId)}` : ""}` : "",
  );
  const { ta, locale, run, busy, t } = useAction();
  // Keep spectators in sync without interrupting an organizer's score entry.
  useEffect(() => {
    if (!data || busy || loading || (postId && (data.canScore || data.matches[0]?.result))) return;
    const update = () => {
      if (document.visibilityState === "visible" && navigator.onLine) refresh();
    };
    const timer = window.setInterval(update, postId ? 15000 : 60000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [data, postId, busy, loading, refresh]);
  const send = (action: string, fields: object = {}) => run(async () => {
    await write("/api/sports", { action, postId, ...fields });
    refresh();
  });
  const fallback = !currentUser
    ? <Link className="arena-btn" href={`/${locale}/profile`}>{ta ? "உள்நுழை" : "Sign in"}</Link>
    : error ? <button type="button" onClick={refresh} className="arena-btn">{t("common.tryAgain")}</button> : "…";
  return { currentUser, data, send, busy, fallback, locale, ta, t, refresh };
}

function statusLabel(value: string, ta: boolean) {
  if (!ta) return value;
  return value === "pending" ? "காத்திருப்பு" : value === "accepted" ? "ஏற்கப்பட்டது" : value === "rejected" ? "நிராகரிப்பு" : value;
}

function TeamCard({ team, currentUser, busy, send, ta, locale, t }: {
  team: Team; currentUser: { id: string } | null; busy: boolean;
  send: (action: string, fields?: object) => Promise<void>; ta: boolean; locale: "en" | "ta";
  t: (key: string) => string;
}) {
  const [editing, setEditing] = useState(false);
  const act = (action: string, target?: string) => send(action, { teamId: team.id, target });
  const members = team.members ?? [];
  const requests = team.requests ?? [];
  const districtName = DISTRICTS.find(d => d.id === team.districtId)?.name[locale];
  return <article className="arena-panel space-y-2">
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold wrap-anywhere">{team.name}</h2>
        <p className="text-xs text-muted">
          {t(`sports.${team.sport}`)}
          {districtName ? ` · ${districtName}` : ""}
          {team.captain && !team.mine ? ` · ${ta ? "கேப்டன்" : "Captain"} ${team.captain.displayName}` : ""}
        </p>
      </div>
      <span className="arena-row shrink-0 text-muted"><Users size={16} />{team.size}</span>
    </div>
    {team.bio && <p className="text-sm wrap-anywhere">{team.bio}</p>}

    {team.mine ? <>
      {requests.map(person => <div className="arena-row border-t border-line pt-1" key={`request-${person.id}`}>
        <PersonLink person={person} />
        <button type="button" className="arena-btn shrink-0" disabled={busy} onClick={() => void act("accept", person.id)}>
          {ta ? "ஏற்க" : "Accept"}
        </button>
        <button type="button" className="arena-btn shrink-0" disabled={busy} onClick={() => void act("decline", person.id)}>
          {ta ? "மறு" : "Decline"}
        </button>
      </div>)}
      {members.map(person => <div className="arena-row border-t border-line pt-1" key={`member-${person.id}`}>
        <PersonLink person={person} />
        {person.id === team.captain?.id && <span className="text-xs text-muted">{ta ? "கேப்டன்" : "Captain"}</span>}
        {person.id !== currentUser?.id && <button type="button" className="arena-btn shrink-0 text-danger" disabled={busy}
          onClick={() => void act("remove", person.id)}>{ta ? "நீக்கு" : "Remove"}</button>}
      </div>)}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2">
        <button type="button" className="arena-btn" aria-expanded={editing} onClick={() => setEditing(value => !value)}>
          {ta ? "அணி சுயவிவரம்" : "Team profile"}
        </button>
        <button type="button" className="min-h-11 px-2 text-danger" disabled={busy}
          onClick={() => {
            if (confirm(ta ? "அணியை நீக்கவா? விண்ணப்பங்களும் ரத்தாகும்." : "Disband team and cancel applications?")) void act("disband");
          }}>{ta ? "அணியை நீக்கு" : "Disband team"}</button>
      </div>
      {editing && <form key={`${team.bio ?? ""}:${team.districtId ?? ""}`} className="space-y-2 rounded-xl bg-soft p-3"
        onSubmit={event => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void send("profile", { teamId: team.id, bio: form.get("bio"), districtId: form.get("districtId") });
          setEditing(false);
        }}>
        <label className="block text-sm">{ta ? "அணி அறிமுகம்" : "Team bio"}
          <textarea name="bio" rows={2} maxLength={240} defaultValue={team.bio} className="arena-field resize-y"
            placeholder={ta ? "அணியைப் பற்றி சுருக்கமாக" : "Tell players about your team"} />
        </label>
        <label className="block text-sm">{ta ? "மாவட்டம்" : "District"}
          <select name="districtId" defaultValue={team.districtId ?? ""} className="arena-field">
            <option value="">{ta ? "தேர்ந்தெடு" : "Not specified"}</option>
            {DISTRICTS.map(d => <option key={d.id} value={d.id}>{d.name[locale]}</option>)}
          </select>
        </label>
        <button type="submit" className="arena-btn bg-action text-white" disabled={busy}>{ta ? "சேமி" : "Save team profile"}</button>
      </form>}
    </> : <button type="button" className="arena-btn w-full justify-center"
      disabled={busy || (!team.joined && !team.requested && team.canApply === false)}
      onClick={() => void act(team.joined || team.requested ? "leave" : "apply")}>
      {team.joined ? (ta ? "அணியை விட்டு விலகு" : "Leave team") :
        team.requested ? (ta ? "விண்ணப்பத்தை ரத்து செய்" : "Cancel request") :
        (ta ? "சேர விருப்பம்" : "Request to join")}
    </button>}
  </article>;
}

function Checkout({post,team,refresh}:{post:FeedPost;team:Team;refresh:()=>void}) {
  const {ta,locale,busy,run}=useAction();
  const params=useSearchParams();
  const orderId=params.get("team")===team.id?params.get("checkout"):null;
  const fields={teamId:team.id,postId:post.id,locale};
  const [unavailable,setUnavailable]=useState(false);
  return <div className="space-y-1">
    <button className="arena-btn bg-action text-white" disabled={busy} onClick={()=>run(async()=>{
      setUnavailable(false);
      try{
        let reference=orderId;
        if(!reference){
          const result=await write<{orderId:string;url:string;simulated:boolean}>("/api/sports/checkout",{...fields,action:"create"});
          if(!result.simulated){window.location.assign(result.url);return;}
          if(!confirm(ta?`₹${post.registrationINR} சோதனைப் பதிவை உறுதிப்படுத்தவா? பணம் வசூலிக்கப்படாது.`:`Simulate ₹${post.registrationINR} registration? No money will be collected.`))return;
          reference=result.orderId;
        }
        await write("/api/sports/checkout",{...fields,action:"confirm",orderId:reference});
        if(orderId)window.history.replaceState(null,"",`${location.pathname}#match`);
        refresh();
      }catch{setUnavailable(true);}
    })}>{orderId?(ta?"கட்டணத்தைச் சரிபார்":"Verify test payment"):(ta?"சோதனைக் கட்டணம்":"Test checkout")} · ₹{post.registrationINR} · {team.name}</button>
    {unavailable&&<p role="alert" className="text-danger">{ta?"சோதனைக் கட்டணத்தை உறுதிப்படுத்த முடியவில்லை.":"Could not verify test checkout. Please retry."}</p>}
  </div>;
}

export function MatchActions({ post }: { post: FeedPost }) {
  const { currentUser, data, send, busy, fallback, locale, ta, refresh } = useSports(post.id);
  const match = data?.matches[0];
  const owner = match?.mine ?? (!!currentUser && currentUser.id === post.authorId);
  const now = data?.now;
  const start = matchStart(post.date, post.time);
  const started = now !== undefined && Number.isFinite(start) && start <= now;
  const result = match?.result ?? data?.results[0]?.result ?? post.result;
  const live = match?.live ?? data?.live ?? undefined;
  const bracket = match?.bracket ?? data?.bracket ?? undefined;
  const open = !result && !live && !bracket && !started;
  const myEntry = data?.entries.find(entry => entry.userId === currentUser?.id);
  const teams = data?.teams.filter(team => team.mine && team.sport === post.sport) ?? [];
  const canRemind = Number.isFinite(start) && now !== undefined && start > now;

  return <section id="match" className="arena-panel mx-3 mb-6 space-y-3 text-sm">
    <h2 className="text-lg font-bold">{post.tournament ? (ta ? "தொடர் போட்டி" : "Tournament") : (ta ? "போட்டி" : "Match")}</h2>
    {post.venue && <a className="arena-row min-h-11 font-semibold text-link" target="_blank" rel="noopener noreferrer"
      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${post.venue}, ${post.districtId}, Tamil Nadu`)}`}>
      <MapPin size={17} /><span className="wrap-anywhere">{post.venue} ↗</span></a>}

    {!data ? fallback : <>
      {!result&&match?.canInteract!==false&&<LiveRoom key={post.id} id={post.id} broadcast owner={owner}/>}
      {live && <Scoreboard live score={live} />}
      {result && <Scoreboard score={result} />}

      <div className="flex flex-wrap items-center gap-2">
        {myEntry ? <>
          <strong>{statusLabel(myEntry.status, ta)}</strong>
          {myEntry.testPaidINR&&<span>{ta?"சோதனைக் கட்டணம்":"Test payment"} · ₹{myEntry.testPaidINR} ✓</span>}
          {open && <button type="button" className="arena-btn" disabled={busy}
            onClick={() => void send("withdraw", { teamId: myEntry.teamId })}>{ta ? "விலகு" : "Withdraw"}</button>}
        </> : !open || match?.canInteract === false ? null : !post.tournament ? (
          <button type="button" className="arena-btn bg-action text-white" disabled={busy}
            onClick={() => void send("join")}>{ta ? "போட்டியில் சேர்" : "Join match"}</button>
        ) : teams.length ? teams.map(team => post.registrationINR?<Checkout key={team.id} post={post} team={team} refresh={refresh}/>:
          <button type="button" key={team.id} className="arena-btn bg-action text-white" disabled={busy}
            onClick={() => void send("join", { teamId: team.id })}>
            {ta ? "விண்ணப்பி" : "Apply"} · {team.name}
          </button>) : (
          <Link className="arena-btn" href={`/${locale}/sports`}>{ta ? "அணியை உருவாக்கு" : "Create a team to apply"}</Link>
        )}
        {(data.watching || (!result && match?.canInteract !== false)) && <button type="button" className="arena-btn" aria-pressed={!!data.watching} disabled={busy}
          onClick={() => void send(data.watching ? "unwatch" : "watch")}>
          <Radio size={16} />{data.watching ? (ta ? "நேரலை அறிவிப்பு ஆன்" : "Live updates on") : (ta ? "நேரலை அறிவிப்பு" : "Live updates")}
        </button>}
        {post.date && !live && !result && (data.reminder || (canRemind && match?.canInteract !== false)) && <button type="button" className="arena-btn" disabled={busy}
          onClick={() => void send(data.reminder ? "cancel" : "remind")}>
          <Bell size={16} />{data.reminder
            ? (ta ? "நினைவூட்டலை ரத்து செய்" : "Cancel reminder")
            : (ta ? "ஒரு மணி நேரம் முன் நினைவூட்டு" : "Remind me 1h before")}
        </button>}
      </div>
      {!result && !live && !open && <p className="text-muted">{ta ? "பதிவு முடிந்தது" : "Registration closed"}</p>}

      {open && post.date && !data.reminder && !canRemind && <p className="text-xs text-muted">
        {ta ? "நினைவூட்டல் காலம் முடிந்துவிட்டது." : "The reminder window has passed."}
      </p>}

      {bracket && <Rounds bracket={bracket} live={live} canScore={owner && !!data.canScore}
        version={data.scoreVersion ?? 0} send={send} busy={busy} />}
      {owner && <>
        <details>
          <summary className="cursor-pointer py-3 font-semibold">{ta ? "பதிவுகள்" : "Registrations"} · {data.entries.length}</summary>
          {data.entries.length ? data.entries.map((entry, index) => (
            <div key={`${entry.postId}:${entry.userId}:${entry.teamId}:${index}`} className="arena-row border-t border-line py-2">
              {entry.player && <PersonLink person={entry.player} />}
              <span className="min-w-0 text-muted wrap-anywhere">
                {entry.team ? `${entry.team} · ` : ""}{statusLabel(entry.status, ta)}
                {entry.testPaidINR&&` · ₹${entry.testPaidINR} (${ta?"சோதனை":"test"})`}
              </span>
              {entry.status === "pending" && post.tournament && !bracket && !live && !result && <>
                <button type="button" className="arena-btn shrink-0" disabled={busy}
                  onClick={() => void send("approve", { teamId: entry.teamId })}>{ta ? "ஏற்க" : "Approve"}</button>
                <button type="button" className="arena-btn shrink-0" disabled={busy}
                  onClick={() => void send("reject", { teamId: entry.teamId })}>{ta ? "மறு" : "Reject"}</button>
              </>}
            </div>
          )) : <p className="py-2 text-muted">{ta ? "இன்னும் பதிவுகள் இல்லை." : "No registrations yet."}</p>}
        </details>

        {data.canScore && !bracket && <>
          {post.tournament && !result && !live && (
            <button type="button" className="arena-btn" disabled={busy}
              onClick={() => {
                if (confirm(ta ? "அனுமதிக்கப்பட்ட அணிகளிலிருந்து நாக் அவுட் சுற்றுகளை உருவாக்கவா?" : "Generate the knockout bracket from approved teams?"))
                  void send("bracket", { scoreVersion: data.scoreVersion ?? 0 });
              }}>
              <Trophy size={16} />{ta ? "நாக் அவுட் சுற்றுகளை உருவாக்கு" : "Generate knockout bracket"}
            </button>
          )}
          <ScoreEditor score={result ?? live} finished={!!result} send={send} busy={busy} version={data.scoreVersion ?? 0} />
        </>}
      </>}
      <ScoreCards postId={post.id} edit={!!data.canScore} live={!result}/>
    </>}
    <Link className="block py-2 font-semibold text-link" href={`/${locale}/sports`}>
      {ta ? "அணிகள் மற்றும் தரவரிசை" : "Teams & standings"} →
    </Link>
  </section>;
}

type HubTab = "teams" | "standings" | "matches" | "scouting" | "grounds";

export function Sports() {
  const { data, send, busy, fallback, ta, t, currentUser, locale,refresh } = useSports();
  const [tab, setTab] = useState<HubTab>("teams");
  const [sport, setSport] = useState("cricket");
  const teams = data?.teams.filter(team => team.sport === sport) ?? [];
  const matches = data?.matches ?? [];
  const sportMatches = matches.filter(match => match.sport === sport);
  const registered = new Set((data?.entries ?? []).map(entry => entry.postId));
  const tabs: { id: HubTab; label: string; icon: typeof Users }[] = [
    { id: "teams", label: ta ? "அணிகள்" : "Teams", icon: Users },
    { id: "standings", label: ta ? "தரவரிசை" : "Standings", icon: Trophy },
    { id: "matches", label: ta ? "போட்டிகள்" : "Matches", icon: CalendarDays },
    { id: "scouting", label: ta ? "வீரர்கள்" : "Scouting", icon: Users },
    { id: "grounds", label: ta ? "மைதானங்கள்" : "Grounds", icon: MapPin },
  ];

  return <section className="space-y-4 px-3 py-6 text-sm">
    <h1 className="text-2xl font-bold">{ta ? "விளையாட்டு மையம்" : "Sports hub"}</h1>
    <div className="flex flex-wrap border-b border-line" role="group" aria-label={ta ? "விளையாட்டு மையப் பிரிவுகள்" : "Sports hub sections"}>
      {tabs.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" aria-pressed={tab === id}
          className="feed-tab arena-row min-w-24 flex-1 justify-center" onClick={() => setTab(id)}>
          <Icon size={18} />{label}
        </button>
      ))}
    </div>

    {!data ? <div className="py-4">{fallback}</div> : <>
      {tab !== "matches" && (
        <select className="arena-field" aria-label={t("social.sportFilter")} value={sport} onChange={event => setSport(event.target.value)}>
          {SPORT_IDS.map(id => <option value={id} key={id}>{t(`sports.${id}`)}</option>)}
        </select>
      )}

      {tab === "matches" && <Calendar matches={matches} now={data.now} registered={registered} />}

      {tab === "standings" && <><ScoreCards sport={sport}/><Rankings matches={sportMatches} /></>}
      {(tab==="scouting"||tab==="grounds")&&<SportsDirectory key={tab+sport} sport={sport} grounds={tab==="grounds"} clubs={teams.filter(team=>team.mine)} update={refresh}/>}

      {tab === "teams" && <>
        <form className="grid grid-cols-[1fr_auto] items-center gap-2" onSubmit={event => {
          event.preventDefault();
          const name = new FormData(event.currentTarget).get("name");
          void send("create", { sport, name });
        }}>
          <input name="name" required minLength={2} maxLength={60} className="arena-field"
            aria-label={ta ? "அணியின் பெயர்" : "Team name"} placeholder={ta ? "அணியின் பெயர்" : "Team name"} />
          <button type="submit" className="arena-btn bg-action text-white" disabled={busy}>{ta ? "உருவாக்கு" : "Create team"}</button>
        </form>
        {teams.length ? teams.map(team =>
          <TeamCard key={team.id} team={team} currentUser={currentUser} busy={busy} send={send} ta={ta} locale={locale} t={t} />
        ) : <p className="text-center text-muted">{ta ? "முதல் அணியை உருவாக்குங்கள்." : "Create the first team for this sport."}</p>}

        <h2 className="pt-2 text-base font-bold">{ta ? "எனது பதிவுகள்" : "My registrations"}</h2>
        {data.entries.length ? data.entries.map(entry => (
          <Link className="block py-2 text-link wrap-anywhere" href={`/${locale}/post/${entry.postId}`} key={`${entry.postId}:${entry.teamId}`}>
            {entry.team || (ta ? "போட்டி" : "Match")} · {statusLabel(entry.status, ta)} →
          </Link>
        )) : <p className="text-muted">{ta ? "இன்னும் எந்தப் போட்டிக்கும் பதிவு செய்யவில்லை." : "No match registrations yet."}</p>}
      </>}
    </>}
  </section>;
}
