"use client";

import React, { useEffect, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import type { MatchLevel, PostType, SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { SPORT_IDS } from "@/lib/sport-themes";
import { validateIndianPhone, validatePosterFile } from "@/lib/validation";
import { useArena } from "../ArenaProvider";

type ComposerTab =
  | "match"
  | "tournament"
  | "looking_for_players"
  | "result"
  | "training"
  | "discussion";

export function PostComposerModal() {
  const {
    locale,
    t,
    composerOpen,
    setComposerOpen,
    currentUser,
    districts,
    venues,
    manualDistrict,
    createSocialPost,
  } = useArena();

  const [tab, setTab] = useState<ComposerTab>("match");
  const [sport, setSport] = useState<SportId>("volleyball");
  const [matchLevel, setMatchLevel] = useState<MatchLevel>("local");
  const [districtId, setDistrictId] = useState<string>(manualDistrict ?? "erode");
  const [venueId, setVenueId] = useState<string>(venues[0]?.id ?? "");
  const [titleEn, setTitleEn] = useState("");
  const [titleTa, setTitleTa] = useState("");
  const [content, setContent] = useState("");
  const [date, setDate] = useState("2026-12-18");
  const [time, setTime] = useState("18:00");
  const [entryFee, setEntryFee] = useState("Free entry");
  const [slots, setSlots] = useState("2");
  const [positionsNeeded, setPositionsNeeded] = useState("");
  const [skillLevel, setSkillLevel] = useState("District Club");
  const [contactPhone, setContactPhone] = useState("98422 33445");
  const [registrationLink, setRegistrationLink] = useState("");
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [posterErr, setPosterErr] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    if (!composerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setComposerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [composerOpen, setComposerOpen]);

  if (!composerOpen) return null;

  const tabs: { id: ComposerTab; label: string }[] = [
    { id: "match", label: t("social.tabPostMatch") },
    { id: "tournament", label: t("social.tabTournament") },
    { id: "looking_for_players", label: t("social.tabLookingPlayers") },
    { id: "result", label: t("social.tabShareResult") },
    { id: "training", label: t("social.tabTraining") },
    { id: "discussion", label: t("social.tabUpdate") },
  ];

  const handlePoster = (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleSubmit = (asDraft: boolean) => {
    if (titleEn.trim().length < 5) {
      setErrorMsg(t("validation.minTitle"));
      return;
    }
    if (contactPhone && !validateIndianPhone(contactPhone)) {
      setErrorMsg(t("validation.invalidPhone"));
      return;
    }
    if (registrationLink && !registrationLink.startsWith("https://")) {
      setErrorMsg(t("validation.invalidHttps"));
      return;
    }

    setErrorMsg(null);
    const author = currentUser;
    createSocialPost({
      id: `post-${Date.now()}`,
      type: tab as PostType,
      authorId: author?.id ?? "user-organizer",
      authorName: author?.name ?? { en: "Arena Member", ta: "Arena உறுப்பினர்" },
      authorInitials: author?.avatarInitials ?? "AM",
      authorRole:
        author?.role === "player"
          ? "Player"
          : author?.role === "team_manager"
          ? "Team"
          : "Organizer",
      authorVerified: author?.role === "admin" || author?.role === "organizer",
      sport,
      matchLevel,
      districtId,
      venueId: venueId || undefined,
      title: {
        en: titleEn.trim(),
        ta: titleTa.trim() || titleEn.trim(),
      },
      content: {
        en: content.trim() || titleEn.trim(),
        ta: content.trim() || titleTa.trim() || titleEn.trim(),
      },
      mediaUrl: posterPreview ?? undefined,
      date,
      time,
      entryFee: { en: entryFee, ta: entryFee },
      registrationStatus: "open",
      registrationLink: registrationLink.trim() || undefined,
      contactPhone: contactPhone.trim(),
      slotsTotal: tab === "looking_for_players" ? Number(slots) || 2 : undefined,
      slotsRemaining: tab === "looking_for_players" ? Number(slots) || 2 : undefined,
      positionsNeeded: positionsNeeded
        ? { en: positionsNeeded, ta: positionsNeeded }
        : undefined,
      skillLevel: skillLevel ? { en: skillLevel, ta: skillLevel } : undefined,
      supportCount: 1,
      interestedCount: 1,
      attendingCount: 1,
      comments: [],
      createdAt: new Date().toISOString(),
      approved: true,
      isDraft: asDraft,
    });

    setTitleEn("");
    setTitleTa("");
    setContent("");
    setPreviewMode(false);
    setComposerOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="composer-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:rounded-2xl sm:p-5">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h2 id="composer-modal-title" className="text-lg font-bold">
            {t("social.postSportsUpdate")}
          </h2>
          <button
            type="button"
            onClick={() => setComposerOpen(false)}
            aria-label={t("common.close")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Post Type Tabs */}
        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-9 shrink-0 rounded-xl border px-3 text-xs font-semibold ${
                tab === item.id
                  ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                  : "border-[var(--border)] bg-[var(--background)] text-[var(--muted)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(false);
          }}
          className="mt-3 space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <select
              aria-label={t("navigation.sports")}
              value={sport}
              onChange={(e) => setSport(e.target.value as SportId)}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            >
              {SPORT_IDS.map((s) => (
                <option key={s} value={s}>
                  {t(`sports.${s}`)}
                </option>
              ))}
            </select>

            <select
              aria-label="Match level"
              value={matchLevel}
              onChange={(e) => setMatchLevel(e.target.value as MatchLevel)}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            >
              <option value="local">{t("social.levelLocal")}</option>
              <option value="district">{t("social.levelDistrict")}</option>
              <option value="state">{t("social.levelState")}</option>
            </select>

            <select
              aria-label={t("common.selectDistrict")}
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            >
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {pickLocalized(d.name, locale)}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            placeholder="Headline (e.g. Local Volleyball Match near Erode)"
            className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
          />

          <input
            type="text"
            value={titleTa}
            onChange={(e) => setTitleTa(e.target.value)}
            placeholder="Tamil Headline (optional)"
            className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
          />

          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Match details, rules, reporting time, or player info..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 text-sm"
          />

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            />
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            />
            <select
              value={venueId}
              onChange={(e) => setVenueId(e.target.value)}
              aria-label="Venue"
              className="col-span-2 h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 sm:col-span-1"
            >
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {pickLocalized(v.name, locale)}
                </option>
              ))}
            </select>
          </div>

          {tab === "looking_for_players" && (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                value={positionsNeeded}
                onChange={(e) => setPositionsNeeded(e.target.value)}
                placeholder="Positions (e.g. Striker)"
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={slots}
                onChange={(e) => setSlots(e.target.value)}
                placeholder="Slots"
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
              />
              <input
                type="text"
                value={skillLevel}
                onChange={(e) => setSkillLevel(e.target.value)}
                placeholder="Skill Level"
                className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={entryFee}
              onChange={(e) => setEntryFee(e.target.value)}
              placeholder="Entry fee (e.g. Free entry)"
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            />
            <input
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="Contact phone"
              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
            />
          </div>

          <input
            type="url"
            value={registrationLink}
            onChange={(e) => setRegistrationLink(e.target.value)}
            placeholder="Registration link (https://... optional)"
            className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5"
          />

          <label className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--background)] p-3 text-xs hover:border-[#2FB373]">
            <ImagePlus className="h-4 w-4 text-[#2FB373]" />
            <span>Poster / Image (JPG, PNG, WebP • Max 2 MB)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePoster}
              className="hidden"
            />
          </label>
          {posterErr && <p className="text-[#C8102E]">{posterErr}</p>}

          {previewMode && (
            <div className="rounded-xl border border-[#2FB373]/40 bg-[var(--background)] p-3">
              <p className="font-bold">{titleEn || "Post Preview"}</p>
              <p className="text-[var(--muted)]">{content}</p>
            </div>
          )}

          {errorMsg && <p className="text-[#C8102E]">{errorMsg}</p>}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPreviewMode((p) => !p)}
              className="inline-flex h-11 items-center rounded-xl border border-[var(--border)] px-3.5 font-semibold"
            >
              {t("common.preview")}
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(true)}
              className="inline-flex h-11 items-center rounded-xl border border-[var(--border)] px-3.5 font-semibold"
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
      </div>
    </div>
  );
}
