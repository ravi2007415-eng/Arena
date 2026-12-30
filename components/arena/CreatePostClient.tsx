"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarDays, CirclePlus, ImagePlus, MapPin, Trophy } from "lucide-react";
import type { MatchLevel, SportId } from "@/lib/arena-types";
import { SPORT_IDS } from "@/lib/sport-themes";
import { MEDIA_LIMIT, MEDIA_TYPES } from "@/lib/post-media";
import { useArena } from "../ArenaProvider";
import { SportGlyph } from "./SportGraphics";

const LEVELS: MatchLevel[] = ["local", "district", "state"];
const LEVEL_LABEL_KEYS: Record<MatchLevel, string> = {
  local: "social.levelLocal",
  district: "social.levelDistrict",
  state: "social.levelState",
};

export function CreatePostClient({ initialMedia = false }: { initialMedia?: boolean }) {
  const { locale, t, districts, showToast } = useArena();
  const ta = locale === "ta";
  const [mediaPost, setMediaPost] = useState(initialMedia);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [mediaError, setMediaError] = useState("");
  const [previewReady, setPreviewReady] = useState(false);
  const previewFailed = () => {
    setPreviewReady(false);
    setMediaError(ta ? "கோப்பைத் திறக்க முடியவில்லை. வேறு கோப்பைத் தேர்வு செய்யவும்." : "This file can’t be previewed. Choose another file.");
  };
  const video = file?.type.startsWith("video/");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const [titleEn, setTitleEn] = useState("");
  const [titleTa, setTitleTa] = useState("");
  const [contentEn, setContentEn] = useState("");
  const [contentTa, setContentTa] = useState("");
  const [sport, setSport] = useState<SportId>("volleyball");
  const [matchLevel, setMatchLevel] = useState<MatchLevel>("local");
  const [districtId, setDistrictId] = useState(districts[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [feeEn, setFeeEn] = useState("");
  const [feeTa, setFeeTa] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [result, setResult] = useState<{ approved: boolean; draft: boolean } | null>(null);

  const titleValid = titleEn.trim().length >= 5;

  const resetForm = () => {
    setTitleEn("");
    setTitleTa("");
    setContentEn("");
    setContentTa("");
    setDate("");
    setTime("");
    setFeeEn("");
    setFeeTa("");
    setMediaUrl("");
    setFile(null);
    setPreview("");
    setMediaError("");
    setPreviewReady(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const draft = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "draft";
    const fields = new FormData(event.currentTarget);
    setFormError("");
    if (titleEn.trim().length < 5) {
      setFormError(t("social.titleMinLength"));
      return;
    }
    if (mediaPost && !file) {
      setFormError(ta ? "படம் அல்லது வீடியோவைத் தேர்வு செய்யுங்கள்." : "Choose a photo or video.");
      return;
    }
    if (!file && mediaUrl.trim() && !/^https?:\/\//i.test(mediaUrl.trim())) {
      setFormError(t("social.mediaUrlInvalid"));
      return;
    }
    if (submitting || (file && !previewReady)) return;
    setSubmitting(true);
    try {
      const post = JSON.stringify({
        draft, venue: fields.get("venue"), tournament: fields.has("tournament"),
        type: mediaPost ? (video ? "reel" : "photo") : "match",
        titleEn: titleEn.trim(),
        titleTa: titleTa.trim() || undefined,
        contentEn: contentEn.trim() || undefined,
        contentTa: contentTa.trim() || undefined,
        sport,
        districtId,
        ...(!mediaPost && {
          matchLevel, date, time, entryFeeEn: feeEn.trim(), entryFeeTa: feeTa.trim(),
          mediaUrl: file ? undefined : mediaUrl.trim(),
        }),
      });
      const form = new FormData();
      if (file) {
        form.set("post", post);
        form.set("file", file);
      }
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: file ? undefined : { "Content-Type": "application/json" },
        body: file ? form : post,
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; data?: { approved?: boolean } }
        | null;
      if (!response.ok || !payload?.ok) {
        showToast({ title: locale === "ta" ? t("common.tryAgain") : (payload?.error ?? t("common.tryAgain")), variant: "error" });
        return;
      }
      setResult({ approved: Boolean(payload.data?.approved), draft });
      resetForm();
    } catch {
      showToast({ title: t("common.tryAgain"), variant: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <section className="px-5 py-12 text-center" aria-live="polite">
        <Trophy className="mx-auto h-10 w-10 text-link" strokeWidth={1.6} />
        <h1 className="mt-4 text-lg font-semibold">
          {result.draft ? (ta ? "வரைவு சேமிக்கப்பட்டது" : "Draft saved") : result.approved ? t("social.publishSuccess") : t("social.publishPending")}
        </h1>
        <div className="mt-6 flex flex-col items-center gap-3">
          {result.draft && <Link className="arena-btn" href={`/${locale}/profile`}>{t("navigation.profile")}</Link>}
          <Link
            href={`/${locale}`}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-action px-5 text-sm font-semibold text-white"
          >
            {t("social.backToHome")}
          </Link>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border)] px-5 text-sm font-semibold"
          >
            {t("social.newNotice")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 py-6 sm:px-0" aria-labelledby="create-post-title">
      <h1 id="create-post-title" className="text-xl font-semibold">{t("social.createPostTitle")}</h1>
      <div className="mt-3 grid grid-cols-2 border-b border-line">
        <button className="feed-tab" aria-pressed={!mediaPost} onClick={() => { setMediaPost(false); setFormError(""); }}>{t("social.matchNotice")}</button>
        <button className="feed-tab" aria-pressed={mediaPost} onClick={() => { setMediaPost(true); setFormError(""); }}>{ta ? "படம் / ரீல்" : "Photo / Reel"}</button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-6">
        <div className="space-y-2">
          {file && preview ? (
            <>
              {video ? <video src={preview} controls playsInline preload="metadata" onError={previewFailed}
                onLoadedMetadata={e => e.currentTarget.videoWidth ? setPreviewReady(true) : previewFailed()}
                className="max-h-80 w-full rounded-xl bg-black" /> : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="" onLoad={() => setPreviewReady(true)} onError={previewFailed} className="max-h-80 w-full rounded-xl object-contain" />
              )}
              <button className="min-h-10 text-sm font-semibold wrap-anywhere text-danger" type="button" onClick={() => { setFile(null); setPreview(""); setPreviewReady(false); setMediaError(""); }}>
                {ta ? "நீக்கு" : "Remove"} · {file.name}
              </button>
            </>
          ) : (
            <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-soft p-3 text-center text-sm font-bold focus-within:ring-2 focus-within:ring-link">
              <ImagePlus size={32} strokeWidth={1.6} />
              {ta ? "படம் அல்லது வீடியோ சேர்க்கவும்" : "Add a photo or video"}
              {!mediaPost && <span className="text-xs font-normal text-muted">{ta ? "விருப்பம்" : "Optional"}</span>}
              <input type="file" accept={MEDIA_TYPES.join(",")} className="sr-only" onChange={(event) => {
                const selected = event.target.files?.[0];
                event.target.value = "";
                if (!selected) return;
                if (!MEDIA_TYPES.includes(selected.type) || !selected.size || selected.size > MEDIA_LIMIT) {
                  setMediaError(ta ? "கோப்பின் வகை அல்லது அளவைச் சரிபார்க்கவும்." : "Check the file type and size, then try again.");
                  return;
                }
                setFile(selected);
                setPreviewReady(false);
                setMediaError("");
                setPreview(URL.createObjectURL(selected));
                setFormError("");
              }} />
            </label>
          )}
          {mediaError && <p role="alert" className="text-sm text-danger">{mediaError}</p>}
          <p className="text-xs text-muted">{t("social.mediaHint")}</p>
          <p className="text-xs text-muted">{ta ? "அங்கீகரிக்கப்பட்ட வீடியோக்கள் ரீல்ஸிலும் தோன்றும்." : "Approved videos also appear in Reels."}</p>
          {!file && !mediaPost && (
            <details>
              <summary className="py-2 text-sm font-medium">{t("social.fieldMedia")}</summary>
              <input type="url" aria-label={t("social.fieldMedia")} value={mediaUrl} onChange={e => setMediaUrl(e.target.value)}
                placeholder={t("social.placeholderMedia")} className="h-11 w-full rounded-lg border border-line bg-background px-3 text-sm" />
              {/^https?:\/\//i.test(mediaUrl.trim()) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl.trim()} alt="" className="mt-2 max-h-80 w-full rounded-lg object-contain" />
              )}
            </details>
          )}
        </div>
        <div className="space-y-3">
          <label className="block text-sm font-medium">
            {t("social.fieldTitle")} <span className="text-danger">*</span>
            <input
              required
              minLength={5}
              maxLength={120}
              value={titleEn}
              onChange={(event) => setTitleEn(event.target.value)}
              placeholder={t("social.placeholderTitle")}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
          {!titleValid && titleEn.length > 0 && (
            <p className="text-xs text-danger">{t("social.titleMinLength")}</p>
          )}
          <label className="block text-sm font-medium">
            {t("social.fieldTitleTa")}
            <input
              maxLength={120}
              value={titleTa}
              onChange={(event) => setTitleTa(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-medium">
            {t("social.fieldCaption")}
            <textarea
              rows={3}
              maxLength={1000}
              value={contentEn}
              onChange={(event) => setContentEn(event.target.value)}
              placeholder={t("social.placeholderCaption")}
              className="mt-1.5 w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm font-medium">
            {t("social.fieldCaptionTa")}
            <textarea
              rows={2}
              maxLength={1000}
              value={contentTa}
              onChange={(event) => setContentTa(event.target.value)}
              className="mt-1.5 w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
          </label>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t("social.fieldSport")}</legend>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {SPORT_IDS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={sport === item}
                onClick={() => setSport(item)}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
                  sport === item
                   ? "border-foreground bg-foreground text-background"
                    : "border-[var(--border)] text-[var(--foreground)]"
                }`}
              >
                <SportGlyph sport={item} className="h-3.5 w-3.5" />
                {t(`sports.${item}`)}
              </button>
            ))}
          </div>
        </fieldset>

        {!mediaPost && <fieldset>
          <legend className="mb-2 text-sm font-medium">{t("social.fieldLevel")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={matchLevel === level}
                onClick={() => setMatchLevel(level)}
                className={`min-h-11 rounded-lg border text-sm font-semibold ${
                  matchLevel === level
                    ? "border-foreground bg-foreground text-background"
                    : "border-[var(--border)]"
                }`}
              >
                {t(LEVEL_LABEL_KEYS[level])}
              </button>
            ))}
          </div>
        </fieldset>}

        <label className="block text-sm font-medium">
          {t("social.fieldDistrict")}
          <select
            value={districtId}
            onChange={(event) => setDistrictId(event.target.value)}
            className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          >
            {districts.map((district) => (
              <option key={district.id} value={district.id}>
                {district.name[locale] || district.name.en}
              </option>
            ))}
          </select>
        </label>

        {!mediaPost && <>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium">
            {t("social.fieldDate")}
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
          <label className="block text-sm font-medium">
            {t("social.fieldTime")}
            <input
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium">
            {t("social.fieldFee")}
            <input
              maxLength={60}
              value={feeEn}
              onChange={(event) => setFeeEn(event.target.value)}
              placeholder={t("social.placeholderFee")}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
          <label className="block text-sm font-medium">
            {t("social.fieldFeeTa")}
            <input
              maxLength={60}
              value={feeTa}
              onChange={(event) => setFeeTa(event.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
        </div>

        </>}

        {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}

        {!mediaPost && <div className="space-y-3 text-sm">
          <label>{ta ? "மைதானம் மற்றும் முகவரி" : "Venue and address"}<input name="venue" maxLength={160} className="arena-field"/></label>
          <label className="arena-row min-h-11"><input type="checkbox" name="tournament"/>{ta ? "தொடர் போட்டி · அணிப் பதிவு" : "Tournament · Team applications"}</label>
        </div>}
        <p className="text-xs text-[var(--muted)]">{t("social.approvalNote")}</p>

        <button
          type="submit"
          disabled={submitting || Boolean(file && !previewReady)}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-action px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          <CirclePlus className="h-4 w-4" />
          {submitting ? t("social.publishing") : t("social.publishNotice")}
        </button>
        <button type="submit" value="draft" disabled={submitting || Boolean(file && !previewReady)} className="arena-btn w-full">{ta ? "வரைவாகச் சேமி" : "Save draft"}</button>

        {!mediaPost && <p className="flex items-center justify-center gap-3 text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{t("social.fieldDistrict")}</span>
          <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{t("social.fieldDate")}</span>
        </p>}
      </form>
    </section>
  );
}
