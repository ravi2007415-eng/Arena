"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Download,
  Megaphone,
  Plus,
  ShieldAlert,
  Trophy,
  Users,
  Wrench,
} from "lucide-react";
import { isoOffsetDate } from "@/lib/arena-seed";
import type { SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { canAccessOrganizer } from "@/lib/rbac";
import { validateFixtureSubmission } from "@/lib/schemas";
import { SPORT_IDS, SPORT_THEMES } from "@/lib/sport-themes";
import { validatePosterFile } from "@/lib/validation";
import { useArena } from "../ArenaProvider";
import { SportScoreboard } from "./LiveMatchClient";
import { EmptyState } from "./SportGraphics";
import { StatusBadge } from "./StatusBadge";

type OrgTab =
  | "overview"
  | "tournaments"
  | "fixtures"
  | "teams"
  | "announcements"
  | "scoring";

export function OrganizerClient() {
  const {
    locale,
    t,
    currentUser,
    demoMode,
    loginAsDemo,
    fixtures,
    teams,
    tournaments,
    venues,
    districts,
    createFixture,
    updateFixtureStatus,
    createTournament,
    createTeam,
    addTournamentAnnouncement,
    showToast,
  } = useArena();

  const [tab, setTab] = useState<OrgTab>("fixtures");

  // Fixture creation / submission form state
  const [sport, setSport] = useState<SportId>("volleyball");
  const [tournamentId, setTournamentId] = useState(tournaments[0]?.id ?? "");
  const [homeTeamId, setHomeTeamId] = useState(teams[0]?.id ?? "");
  const [awayTeamId, setAwayTeamId] = useState(teams[1]?.id ?? "");
  const [titleEn, setTitleEn] = useState("");
  const [titleTa, setTitleTa] = useState("");
  const [date, setDate] = useState(isoOffsetDate(4));
  const [time, setTime] = useState("18:00");
  const [venueId, setVenueId] = useState(venues[0]?.id ?? "");
  const [districtId, setDistrictId] = useState("erode");
  const [format, setFormat] = useState("6v6");
  const [entryFee, setEntryFee] = useState("₹500 / team");
  const [contactPhone, setContactPhone] = useState("98422 33445");
  const [registrationLink, setRegistrationLink] = useState("");
  const [notes, setNotes] = useState("");
  const [posterErr, setPosterErr] = useState<string | null>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [previewOpen, setPreviewOpen] = useState(false);

  // Quick tournament & team & announcement forms
  const [newTourName, setNewTourName] = useState("");
  const [newTeamName, setNewTeamName] = useState("");
  const [announcementText, setAnnouncementText] = useState("");

  if (!canAccessOrganizer(currentUser?.role)) {
    return (
      <div className="space-y-4 rounded-2xl border border-[#C8102E]/40 bg-[#C8102E]/10 p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-6 w-6 shrink-0 text-[#C8102E]" />
          <div>
            <h1 className="text-lg font-bold">{t("common.permissionDenied")}</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t("common.permissionDeniedDesc")}
            </p>
          </div>
        </div>
        {demoMode && (
          <button
            type="button"
            onClick={() => loginAsDemo("organizer@arena.demo")}
            className="inline-flex h-11 items-center rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            Switch to Organizer Demo Account
          </button>
        )}
      </div>
    );
  }

  const handlePosterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    const err = validatePosterFile(file);
    if (err) {
      setPosterErr(err);
      setPosterPreview(null);
      return;
    }
    setPosterErr(null);
    if (file) {
      setPosterPreview(URL.createObjectURL(file));
    }
  };

  const submitFixture = (asDraft: boolean) => {
    const check = validateFixtureSubmission(
      {
        sport,
        tournamentId,
        homeTeamId,
        awayTeamId,
        titleEn,
        titleTa,
        date,
        time,
        venueId,
        districtId,
        format,
        entryFee,
        contactPhone,
        registrationLink,
        notes,
      },
      locale
    );
    setFormErrors(check.errors);
    if (!check.valid || posterErr) return;

    createFixture({
      id: `fix-${Date.now()}`,
      title: { en: titleEn.trim(), ta: titleTa.trim() || titleEn.trim() },
      description: {
        en: notes.trim() || `${SPORT_THEMES[sport].name} ${format} fixture`,
        ta: notes.trim() || `${SPORT_THEMES[sport].name} ${format} போட்டி`,
      },
      sport,
      format,
      tournamentId,
      homeTeamId,
      awayTeamId,
      venueId,
      districtId,
      date,
      time,
      status: "pending",
      registrationStatus: "open",
      entryFee: { en: entryFee.trim(), ta: entryFee.trim() },
      ticketInfo: { en: "Open spectator entry", ta: "திறந்த அனுமதி" },
      weather: { en: "28°C • Clear", ta: "28°C • தெளிவு" },
      expectedAttendance: 1200,
      refereeName: { en: "Senthil Nathan", ta: "செந்தில் நாதன்" },
      refereeId: "user-referee",
      organizerId: currentUser?.id ?? "user-organizer",
      contactPhone: contactPhone.trim(),
      posterUrl: posterPreview ?? `/posters/${sport === "other" ? "other" : sport}.svg`,
      registrationLink: registrationLink.trim() || undefined,
      savedCount: 0,
      approved: false,
      isDraft: asDraft,
      liveScore: {
        homeScore: 0,
        awayScore: 0,
        periodLabel: {
          en: asDraft ? "Draft" : "Pending review",
          ta: asDraft ? "வரைவு" : "ஒப்புதல் நிலுவையில்",
        },
        detailLine: {
          en: asDraft ? "Saved locally as draft" : "Submitted for Admin approval",
          ta: asDraft ? "வரைவாக சேமிக்கப்பட்டது" : "நிர்வாகி ஒப்புதலுக்கு சமர்ப்பிக்கப்பட்டது",
        },
        lastUpdated: new Date().toISOString(),
      },
      events: [],
    });

    setTitleEn("");
    setTitleTa("");
    setNotes("");
    setPreviewOpen(false);
  };

  const exportFixturesJson = () => {
    const blob = new Blob([JSON.stringify(fixtures, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "arena-fixtures.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast({ title: t("common.exportJson"), variant: "success" });
  };

  const myFixtures = fixtures.filter(
    (f) => f.organizerId === currentUser?.id || currentUser?.role === "admin"
  );

  const tabs: { id: OrgTab; label: string }[] = [
    { id: "overview", label: t("fixtures.overview") },
    { id: "fixtures", label: t("tournaments.submitFixture") },
    { id: "tournaments", label: t("tournaments.myTournaments") },
    { id: "teams", label: t("navigation.teams") },
    { id: "announcements", label: t("tournaments.announcements") },
    { id: "scoring", label: t("tournaments.liveScoring") },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wrench className="h-5 w-5 text-[#2FB373]" />
          <h1 className="text-2xl font-bold">{t("navigation.organizer")}</h1>
        </div>
        <button
          type="button"
          onClick={exportFixturesJson}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold"
        >
          <Download className="h-4 w-4" />
          {t("common.exportJson")}
        </button>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex h-10 shrink-0 items-center rounded-xl border px-3.5 text-xs font-semibold ${
              tab === item.id
                ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <Trophy className="h-5 w-5 text-[#2FB373]" />
            <p className="mt-2 text-2xl font-extrabold">{tournaments.length}</p>
            <p className="text-xs text-[var(--muted)]">{t("navigation.tournaments")}</p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <Calendar className="h-5 w-5 text-[#2FB373]" />
            <p className="mt-2 text-2xl font-extrabold">{myFixtures.length}</p>
            <p className="text-xs text-[var(--muted)]">{t("navigation.fixtures")}</p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <Users className="h-5 w-5 text-[#2FB373]" />
            <p className="mt-2 text-2xl font-extrabold">{teams.length}</p>
            <p className="text-xs text-[var(--muted)]">{t("navigation.teams")}</p>
          </div>
        </div>
      )}

      {tab === "fixtures" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitFixture(false);
            }}
            className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs"
          >
            <h2 className="text-base font-bold">{t("tournaments.submitFixture")}</h2>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[var(--muted)]">{t("navigation.sports")}</label>
                <select
                  value={sport}
                  onChange={(e) => {
                    const nextSport = e.target.value as SportId;
                    setSport(nextSport);
                    setFormat(SPORT_THEMES[nextSport].formats[0] ?? "Open");
                  }}
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
                >
                  {SPORT_IDS.map((s) => (
                    <option key={s} value={s}>
                      {t(`sports.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[var(--muted)]">Format</label>
                <input
                  type="text"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[var(--muted)]">Match Title (English)</label>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Madurai Bulls vs Erode Eagles"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
              />
              {formErrors.titleEn && (
                <p className="mt-1 text-[#C8102E]">{formErrors.titleEn}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-[var(--muted)]">Match Title (Tamil optional)</label>
              <input
                type="text"
                value={titleTa}
                onChange={(e) => setTitleTa(e.target.value)}
                placeholder="தமிழ் தலைப்பு"
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[var(--muted)]">Home Team</label>
                <select
                  value={homeTeamId}
                  onChange={(e) => setHomeTeamId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
                >
                  {teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {pickLocalized(tm.name, locale)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[var(--muted)]">Away Team</label>
                <select
                  value={awayTeamId}
                  onChange={(e) => setAwayTeamId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
                >
                  {teams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {pickLocalized(tm.name, locale)}
                    </option>
                  ))}
                </select>
                {formErrors.awayTeamId && (
                  <p className="mt-1 text-[#C8102E]">{formErrors.awayTeamId}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[var(--muted)]">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
                />
              </div>
              <div>
                <label className="mb-1 block text-[var(--muted)]">Time</label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <select
                value={venueId}
                onChange={(e) => setVenueId(e.target.value)}
                aria-label="Venue"
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {pickLocalized(v.name, locale)}
                  </option>
                ))}
              </select>

              <select
                value={districtId}
                onChange={(e) => setDistrictId(e.target.value)}
                aria-label="District"
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
              >
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {pickLocalized(d.name, locale)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={entryFee}
                onChange={(e) => setEntryFee(e.target.value)}
                placeholder="Entry Fee"
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
              />
              <div>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="Contact Mobile"
                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
                />
                {formErrors.contactPhone && (
                  <p className="mt-1 text-[#C8102E]">{formErrors.contactPhone}</p>
                )}
              </div>
            </div>

            <input
              type="url"
              value={registrationLink}
              onChange={(e) => setRegistrationLink(e.target.value)}
              placeholder="Registration Link (https://... optional)"
              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            />
            {formErrors.registrationLink && (
              <p className="text-[#C8102E]">{formErrors.registrationLink}</p>
            )}

            <div>
              <label className="mb-1 block text-[var(--muted)]">
                Poster Upload (JPG, PNG, WebP • Max 2 MB)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePosterChange}
                className="block w-full text-xs"
              />
              {posterErr && <p className="mt-1 text-[#C8102E]">{posterErr}</p>}
            </div>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Rules & notes..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] p-2.5"
            />

            {previewOpen && (
              <div className="rounded-xl border border-[#2FB373]/50 bg-[var(--background)] p-3">
                <p className="font-bold">{titleEn || "Untitled Fixture"}</p>
                <p className="text-[var(--muted)]">
                  {t(`sports.${sport}`)} • {format} • {date} {time}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPreviewOpen((p) => !p)}
                className="inline-flex h-11 items-center rounded-xl border border-[var(--border)] px-3 font-semibold"
              >
                {t("common.preview")}
              </button>
              <button
                type="button"
                onClick={() => submitFixture(true)}
                className="inline-flex h-11 items-center rounded-xl border border-[var(--border)] px-3 font-semibold"
              >
                {t("common.saveDraft")}
              </button>
              <button
                type="submit"
                className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-[#C8102E] px-4 font-bold text-[#F4F1EA]"
              >
                {t("common.publish")}
              </button>
            </div>
          </form>

          {/* My Submitted / Organized Fixtures */}
          <div className="space-y-2.5">
            <h2 className="text-base font-bold">My Scheduled Fixtures ({myFixtures.length})</h2>
            {myFixtures.map((fix) => (
              <div
                key={fix.id}
                className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/${locale}/fixtures/${fix.id}`} className="font-bold hover:underline">
                    {pickLocalized(fix.title, locale)}
                  </Link>
                  <StatusBadge status={fix.status} />
                </div>
                <p className="text-[var(--muted)]">
                  {fix.date} • {fix.time} • {fix.approved ? "Approved" : "Pending Admin Review"}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => updateFixtureStatus(fix.id, "postponed")}
                    className="h-9 rounded-lg border border-[var(--border)] px-2.5 font-semibold"
                  >
                    {t("admin.postpone")}
                  </button>
                  <Link
                    href={`/${locale}/fixtures/${fix.id}/live`}
                    className="inline-flex h-9 items-center rounded-lg bg-[#1F5C42] px-2.5 font-semibold text-[#F4F1EA]"
                  >
                    {t("tournaments.liveScoring")}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "tournaments" && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newTourName.trim().length < 4) return;
              createTournament({
                id: `tour-${Date.now()}`,
                name: { en: newTourName.trim(), ta: newTourName.trim() },
                sport,
                districtId,
                venueId,
                organizerName: currentUser?.name ?? { en: "Organizer", ta: "நடத்துநர்" },
                organizerId: currentUser?.id ?? "user-organizer",
                startDate: isoOffsetDate(7),
                endDate: isoOffsetDate(10),
                registrationStatus: "open",
                status: "upcoming",
                entryFee: { en: "₹1,000", ta: "₹1,000" },
                prizePool: { en: "₹50,000", ta: "₹50,000" },
                rules: { en: "Standard knockout rules", ta: "நாக்-அவுட் விதிகள்" },
                sponsors: ["Arena Tamil Nadu"],
                announcements: [],
                teamIds: [],
                standings: [],
                bracket: [],
                contactPhone,
                bannerUrl: "/posters/volleyball.svg",
              });
              setNewTourName("");
            }}
            className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <input
              type="text"
              value={newTourName}
              onChange={(e) => setNewTourName(e.target.value)}
              placeholder="New Tournament Title"
              className="h-11 min-w-[200px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
            >
              <Plus className="h-4 w-4" />
              {t("tournaments.createTournament")}
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tournaments.map((tr) => (
              <Link
                key={tr.id}
                href={`/${locale}/tournaments/${tr.id}`}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[#2FB373]"
              >
                <p className="font-bold">{pickLocalized(tr.name, locale)}</p>
                <p className="text-xs text-[#2FB373]">{pickLocalized(tr.prizePool, locale)}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {tab === "teams" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newTeamName.trim().length < 2) return;
            createTeam({
              id: `team-${Date.now()}`,
              name: { en: newTeamName.trim(), ta: newTeamName.trim() },
              shortName: newTeamName.trim().slice(0, 3).toUpperCase(),
              sport,
              districtId,
              primaryColor: SPORT_THEMES[sport].primaryColor,
              secondaryColor: "#17191B",
              description: { en: "Registered club team", ta: "பதிவு செய்யப்பட்ட கிளப் அணி" },
              coach: { en: "Club Coach", ta: "பயிற்சியாளர்" },
              wins: 0,
              losses: 0,
              draws: 0,
              recentForm: ["W"],
              contactPhone,
              players: [],
            });
            setNewTeamName("");
          }}
          className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <input
            type="text"
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            placeholder="New Team / Club Name"
            className="h-11 min-w-[200px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
          />
          <button
            type="submit"
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            <Plus className="h-4 w-4" />
            Add Team
          </button>
        </form>
      )}

      {tab === "announcements" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!announcementText.trim() || !tournamentId) return;
            addTournamentAnnouncement(tournamentId, {
              en: announcementText.trim(),
              ta: announcementText.trim(),
            });
            setAnnouncementText("");
          }}
          className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold">
            <Megaphone className="h-4 w-4 text-[#2FB373]" />
            {t("tournaments.announcements")}
          </div>
          <select
            value={tournamentId}
            onChange={(e) => setTournamentId(e.target.value)}
            className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-xs"
          >
            {tournaments.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {pickLocalized(tr.name, locale)}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={announcementText}
            onChange={(e) => setAnnouncementText(e.target.value)}
            placeholder="Match timing or gate announcement..."
            className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
          />
          <button
            type="submit"
            className="inline-flex h-11 items-center rounded-xl bg-[#1F5C42] px-4 text-xs font-semibold text-[#F4F1EA]"
          >
            Send Announcement
          </button>
        </form>
      )}

      {tab === "scoring" && (
        <div className="space-y-4">
          {myFixtures.filter((f) => f.approved).length === 0 ? (
            <EmptyState
              variant="live"
              title={t("fixtures.noLiveMatches")}
              description={t("fixtures.noLiveHint")}
            />
          ) : (
            myFixtures
              .filter((f) => f.approved)
              .slice(0, 3)
              .map((fix) => <SportScoreboard key={fix.id} fixture={fix} />)
          )}
        </div>
      )}
    </div>
  );
}
