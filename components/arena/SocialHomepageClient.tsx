"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BadgeCheck, ChevronLeft, ChevronRight, CircleUserRound, RefreshCw, SlidersHorizontal, X } from "lucide-react";
import type { FeedPost, SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { HomeFeedPostCard } from "./HomeFeedPostCard";
import { LoadingSkeleton } from "./SportGraphics";
import { StoryBar } from "./StoryBar";
import { ArenaLogo } from "./ArenaLogo";
import { SuggestedPlayers, TrendingTopics } from "./DiscoveryPeople";
import { useFeed } from "./useFeed";

const PAGE_SIZE = 5;
const districtsToBrowse = ["chennai", "coimbatore", "madurai", "salem", "tiruchirappalli"];
const colors = ["#df4a31", "#6543cc", "#0b808c", "#ba387d", "#2261ab"];

function FeedSidebar({ posts, onDistrict, showFilters }: {
  posts: FeedPost[]; onDistrict: (id: string) => void; showFilters: () => void;
}) {
  const { currentUser, t, locale, districts, followedOrganizerIds, toggleFollowOrganizer } = useArena();
  const ta = locale === "ta";
  const organizers = Array.from(new Map(posts.map(post => [post.authorId, post])).values())
    .filter(post => post.authorId && post.authorId !== currentUser?.id && !followedOrganizerIds.includes(post.authorId))
    .slice(0, 5);
  return (
    <aside className="sticky top-9 hidden w-[270px] shrink-0 self-start text-sm min-[1120px]:block">
      <Link href={`/${locale}/profile`} className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-soft font-bold">
          {currentUser?.avatarInitials || <CircleUserRound size={32} strokeWidth={1.4} />}
        </span>
        <span className="min-w-0">
          <strong className="block truncate">{currentUser ? pickLocalized(currentUser.name, locale) : (ta ? "அரீனாவில் இணையுங்கள்" : "Join Arena")}</strong>
          <span className="block text-xs text-muted">{currentUser ? t("navigation.profile") : ta ? "உங்கள் அணியைக் காண்க" : "Find your community"}</span>
        </span>
        <span className="ml-auto shrink-0 text-xs font-bold text-link">{currentUser ? (ta ? "காண்க" : "View") : (ta ? "உள்நுழை" : "Log in")}</span>
      </Link>
      <div className="mt-7 mb-3 flex items-center justify-between">
        <h2 className="font-bold text-muted">{organizers.length ? (ta ? "பரிந்துரைகள்" : "Suggested for you") : (ta ? "மாவட்டங்கள்" : "Explore districts")}</h2>
        <button className="min-h-10 text-xs font-bold" onClick={showFilters}>{ta ? "வடிகட்டு" : "Filters"}</button>
      </div>
      <div className="grid gap-3.5">
        {organizers.length ? organizers.map((post, i) => (
          <div key={post.authorId} className="flex items-center gap-3">
            <span style={{ background: colors[i] }} className="grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold text-white">{post.authorInitials}</span>
            <div className="min-w-0">
              <p className="truncate font-bold">{pickLocalized(post.authorName, locale)}</p>
              <p className="text-xs text-muted">{t(`sports.${post.sport}`)}</p>
            </div>
            <button className="ml-auto min-h-11 text-xs font-bold text-link" onClick={() => toggleFollowOrganizer(post.authorId)}>{t("social.followOrganizer")}</button>
          </div>
        )) : districtsToBrowse.map((id, i) => {
          const district = districts.find(item => item.id === id);
          return district && (
            <button key={id} onClick={() => onDistrict(id)} className="flex min-h-11 items-center gap-3 text-left font-semibold hover:text-link">
              <span className="grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold tracking-wide" style={{ background: `${colors[i]}20`, color: colors[i] }}>
                <span className="dark:brightness-175">{id.slice(0, 2).toUpperCase()}</span>
              </span>
              {pickLocalized(district.name, locale)}
              <ChevronRight size={16} className="ml-auto text-muted" />
            </button>
          );
        })}
      </div>
      <SuggestedPlayers compact />
      <footer className="mt-9 flex flex-wrap gap-x-3 gap-y-2 text-xs text-muted">
        <Link href="/about">{ta ? "அறிமுகம்" : "About"}</Link>
        <Link href="/contact">{ta ? "தொடர்பு" : "Contact"}</Link>
        <Link href="/privacy">{ta ? "தனியுரிமை" : "Privacy"}</Link>
        <Link href="/terms">{ta ? "விதிகள்" : "Terms"}</Link>
        <p className="mt-2 w-full">© Arena · {ta ? "தமிழ்நாடு" : "Tamil Nadu"}</p>
      </footer>
    </aside>
  );
}

// Editorial slides are separate from user posts and never affect social counts.
function WelcomeSlides() {
  const { locale, t } = useArena();
  const ta = locale === "ta";
  const [slide, setSlide] = useState(0);
  const slides = [
    ["athletics", ta ? "களத்தில் சந்திப்போம்." : "See you on the track.", ta ? "உள்ளூர் போட்டிகளைத் தேடுங்கள்." : "Find local matches across Tamil Nadu.", "explore", t("navigation.explore")],
    ["tennis", ta ? "உங்கள் ஆட்டம்." : "Your game, your story.", ta ? "போட்டி அறிவிப்பைப் பகிருங்கள்." : "Share a match notice or a photo with your community.", "post", t("navigation.createPost")],
    ["basketball", ta ? "சிறந்த தருணங்கள்." : "Replay the highlights.", ta ? "ஆட்டத்தின் சிறந்த தருணங்களைப் பாருங்கள்." : "Catch the best moments from the court.", "reels", t("navigation.reels")],
  ];
  const [image, title, description, href, action] = slides[slide];
  return (
    <section aria-label={ta ? "அரீனா அறிமுகம்" : "Welcome to Arena"}>
      <div className="flex items-center gap-3 px-3 py-3 sm:px-0">
        <ArenaLogo className="size-10 !rounded-full" />
        <div>
          <p className="flex items-center gap-1 text-sm font-bold">Arena <BadgeCheck className="size-4 fill-action text-white" /></p>
          <p className="text-xs text-muted">{ta ? "தமிழ்நாடு" : "Tamil Nadu"}</p>
        </div>
        <span className="ml-auto text-xs font-medium text-muted">{ta ? "அறிமுகம்" : "Getting started"}</span>
      </div>
      <div className="relative isolate aspect-square overflow-hidden bg-black text-white sm:rounded-lg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/sports/${image}.webp`} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 via-black/60 to-transparent px-6 pt-24 pb-6 sm:px-8 sm:pb-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-4xl">{title}</h2>
          <p className="mt-1 text-sm">{description}</p>
          <Link href={`/${locale}/${href}`} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-black">{action}<ChevronRight size={16} /></Link>
        </div>
        {[-1, 1].map((step) => (
          <button key={step} onClick={() => setSlide((slide + step + slides.length) % slides.length)}
            aria-label={step === 1 ? (ta ? "அடுத்து" : "Next") : (ta ? "முந்தையது" : "Previous")}
            className={`absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center ${step === 1 ? "right-1" : "left-1"}`}>
            <span className="rounded-full bg-white/90 p-1 text-black shadow-md">{step === 1 ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</span>
          </button>
        ))}
      </div>
      <div className="flex justify-center gap-1.5 py-3" aria-live="polite">
        <span className="sr-only">{title}</span>
        {slides.map(([id], index) => <span key={id} className={`size-1.5 rounded-full ${index === slide ? "bg-link" : "bg-line"}`} />)}
      </div>
    </section>
  );
}

export function SocialHomepageClient() {
  const { locale, t, districts, followedOrganizerIds } = useArena();
  const ta = locale === "ta";
  const [tab, setTab] = useState(0);
  const [sport, setSport] = useState<SportId | "all">("all");
  const [district, setDistrict] = useState("all");
  const { posts, trending, loading, loadError, loadPosts, retrying, end } = useFeed("feed",
    (sport!=="all"?`&sport=${sport}`:"")+(district!=="all"?`&districtId=${district}`:"") +
    (tab === 0 ? "&rank=forYou&discover=1" : tab === 1 ? "&following=1&discover=1" : "&matches=1&discover=1"),
    tab === 1 ? followedOrganizerIds : undefined);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [open, setOpen] = useState(false);
  const more = useRef<HTMLDivElement>(null);
  const filtered = posts.filter(post =>
    (tab !== 2 || post.type === "match") &&
    (sport === "all" || sport === post.sport) &&
    (district === "all" || district === post.districtId)
  );
  const filtering = sport !== "all" || district !== "all";
  const clear = () => { setSport("all"); setDistrict("all"); setVisible(PAGE_SIZE); };
  useEffect(() => {
    const target = more.current;
    if (!target || visible >= filtered.length) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisible(n => n + PAGE_SIZE);
    }, { rootMargin: "320px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [visible, filtered.length]);

  return (
    <div className="flex justify-center gap-14 pb-8 lg:pt-6 min-[1120px]:px-5">
      <section aria-label={t("social.matchNoticeFeed")} className="w-full min-w-0 max-w-[520px]">
        <div className={`flex items-center border-b border-line px-3 sm:gap-7 sm:px-0 ${ta ? "gap-2" : "gap-4"}`}>
          {[t("social.forYou"), t("social.rankFollowing"), ta ? "போட்டிகள்" : "Matches"].map((label, i) => (
            <button key={i} aria-pressed={tab === i} className="feed-tab" onClick={() => { setTab(i); setVisible(PAGE_SIZE); }}>{label}</button>
          ))}
          <button aria-label={ta ? "வடிகட்டிகள்" : "Filters"} aria-expanded={open} onClick={() => setOpen(!open)}
            className={`ml-auto grid size-11 shrink-0 place-items-center ${filtering || open ? "text-link" : ""}`}><SlidersHorizontal size={20} /></button>
        </div>
        {open && (
          <div className="grid grid-cols-2 gap-2 px-3 pt-3 text-sm sm:px-0">
            <select aria-label={t("social.sportFilter")} value={sport} onChange={e => { setSport(e.target.value as SportId | "all"); setVisible(PAGE_SIZE); }} className="h-11 rounded-lg bg-soft px-3">
              <option value="all">{ta ? "எல்லா விளையாட்டுகளும்" : "All sports"}</option>
              {SPORT_IDS.map(id => <option key={id} value={id}>{t(`sports.${id}`)}</option>)}
            </select>
            <select aria-label={t("social.manualDistrict")} value={district} onChange={e => { setDistrict(e.target.value); setVisible(PAGE_SIZE); }} className="h-11 rounded-lg bg-soft px-3">
              <option value="all">{t("social.allTamilNadu")}</option>
              {districts.map(item => <option key={item.id} value={item.id}>{pickLocalized(item.name, locale)}</option>)}
            </select>
          </div>
        )}
        {filtering && (
          <button className="flex min-h-11 items-center gap-2 px-3 text-sm font-semibold text-link sm:px-0" onClick={clear} aria-label={t("social.clearFilters")}>
            {[sport !== "all" && t(`sports.${sport}`), pickLocalized(districts.find(d => d.id === district)?.name, locale)].filter(Boolean).join(" · ")} <X size={16} />
          </button>
        )}
        <StoryBar sport={sport} feedUnavailable={loadError && !posts.length}
          selectSport={(id) => { setSport(id === sport ? "all" : id); setVisible(PAGE_SIZE); }} />
        <div className="px-3 sm:px-0"><TrendingTopics trending={trending} onSport={id => {
          const next = SPORT_IDS.find(item => item === id);
          if (next) { setTab(0); setSport(next); setVisible(PAGE_SIZE); }
        }} /></div>
        {loading ? <LoadingSkeleton /> : filtered.length ? (
          <div className="divide-y divide-line">
            {filtered.slice(0, visible).map(post => <HomeFeedPostCard key={post.id} post={post} />)}
            {visible < filtered.length && <div ref={more} className="h-10" />}
          </div>
        ) : (
          <>
            {!loadError && tab === 0 && !filtering && <WelcomeSlides />}
            <div role="status" className="px-4 py-4 text-center text-sm text-muted">
              {loadError ? (
                <div className="flex flex-col items-center gap-3 py-6">
                  <p className="font-semibold text-foreground">{ta ? "பதிவுகளை இப்போது ஏற்ற முடியவில்லை." : "The feed is temporarily unavailable."}</p>
                  <button type="button" disabled={retrying} aria-busy={!!retrying}
                    onClick={() => window.dispatchEvent(new Event("arena-refresh"))}
                    className="arena-btn text-link">
                    <RefreshCw aria-hidden size={16} className={retrying ? "motion-safe:animate-spin" : ""} />
                    {retrying ? t("social.loadingMatchNotices") : t("common.tryAgain")}
                  </button>
                </div>
              ) : (
                <>
                  <p>{filtering ? (ta ? "பொருந்தும் பதிவுகள் இல்லை." : "No posts match these filters.") : tab === 1 ? (ta ? "நீங்கள் பின்தொடர்பவர்களின் பதிவுகள் இங்கே தோன்றும்." : "Posts from organizers you follow will appear here.") : t("social.noMatchNoticesDescription")}</p>
                  {filtering ? <button className="min-h-11 font-bold text-link" onClick={clear}>{t("social.clearFilters")}</button> :
                    <Link className="inline-flex min-h-11 items-center font-bold text-link" href={`/${locale}/${tab === 1 ? "explore" : "post"}`}>{tab === 1 ? t("navigation.explore") : t("social.postFirstNotice")}</Link>}
                </>
              )}
            </div>
          </>
        )}
        <div ref={end}/>
        {posts.length>0 && loadError && <button className="arena-btn" disabled={retrying} onClick={loadPosts}>{t("common.tryAgain")}</button>}
      </section>
      <FeedSidebar posts={posts} onDistrict={id => { setDistrict(id); setVisible(PAGE_SIZE); window.scrollTo(0, 0); }}
        showFilters={() => { setOpen(true); window.scrollTo(0, 0); }} />
    </div>
  );
}
