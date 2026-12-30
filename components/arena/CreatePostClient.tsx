"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarDays, CirclePlus, MapPin, Trophy } from "lucide-react";
import type { MatchLevel, SportId } from "@/lib/arena-types";
import { parseCaptions } from "@/lib/captions";
import { uploadPost } from "@/lib/composer-media";
import { SPORT_IDS } from "@/lib/sport-themes";
import { MEDIA_LIMIT } from "@/lib/post-media";
import { localPublishTime, scheduleLabel, validPublishTime } from "@/lib/post-schedule";
import { useArena } from "../ArenaProvider";
import { CaptionField } from "./CaptionField";
import { ComposerMedia } from "./ComposerMedia";
import { SportGlyph } from "./SportGraphics";
import { usePostDraft } from "./usePostDraft";

const LEVELS: MatchLevel[] = ["local", "district", "state"];
const LEVEL_LABEL_KEYS: Record<MatchLevel, string> = {
  local: "social.levelLocal",
  district: "social.levelDistrict",
  state: "social.levelState",
};

export function CreatePostClient({ initialMedia = false }: { initialMedia?: boolean }) {
  const { locale, t, districts, showToast, currentUser } = useArena();
  const ta = locale === "ta";
  const { draft, update, reset, status } = usePostDraft(currentUser?.id, initialMedia, districts[0]?.id ?? "");
  const [mediaBusy, setMediaBusy] = useState(false);
  const [mediaBlocked, setMediaBlocked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [formError, setFormError] = useState("");
  const [result, setResult] = useState<{ approved: boolean; draft: boolean; publishAt?: string } | null>(null);
  const scheduling = draft.publishTime != null;

  const announced = useRef(false);
  useEffect(() => {
    if (status === "restored" && !announced.current) {
      announced.current = true;
      showToast({ title: ta ? "சேமிக்கப்பட்ட வரைவு மீட்டெடுக்கப்பட்டது." : "Restored your saved draft.", variant: "info" });
    }
  }, [status, showToast, ta]);

  const titleValid = draft.titleEn.trim().length >= 5;
  const singleVideo = draft.items.length === 1 && Boolean(draft.items[0].video);
  const totalSize = draft.items.reduce((sum, item) => sum + item.file.size, 0);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const draftAction = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "draft";
    const publishAt = scheduling && !draftAction ? localPublishTime(draft.publishTime ?? "") : undefined;
    setFormError("");
    if (publishAt !== undefined && !validPublishTime(publishAt, draft.mediaPost ? undefined : draft.date, draft.time)) {
      setFormError(scheduleLabel(ta));
      event.currentTarget.querySelector<HTMLInputElement>("[name=publishTime]")?.focus();
      return;
    }
    if (titleValid === false) {
      setFormError(t("social.titleMinLength"));
      return;
    }
    if (draft.items.length > 1 && draft.items.some(item => item.video)) {
      setFormError(ta ? "ஒரு வீடியோ அல்லது பல படங்கள் மட்டும்." : "Choose one video or several photos.");
      return;
    }
    if (draft.mediaPost && draft.items.length === 0) {
      setFormError(ta ? "படம் அல்லது வீடியோவைத் தேர்வு செய்யுங்கள்." : "Choose a photo or video.");
      return;
    }
    if (totalSize > MEDIA_LIMIT) {
      setFormError(ta ? "கோப்புகளின் மொத்த அளவு 4 MiB-க்குள் இருக்க வேண்டும்." : "Keep the combined upload under 4 MiB.");
      return;
    }
    if (!draft.items.length && draft.mediaUrl.trim() && !/^https?:\/\//i.test(draft.mediaUrl.trim())) {
      setFormError(t("social.mediaUrlInvalid"));
      return;
    }
    if (singleVideo && draft.items[0].video && !parseCaptions(draft.items[0].video.subtitles)) {
      setFormError(ta ? "வீடியோ வசன வடிவத்தைச் சரிபார்க்கவும்." : "Check the video caption timing and format.");
      return;
    }
    if (submitting || mediaBusy || (draft.items.length > 0 && mediaBlocked && !draftAction)) return;
    const video = draft.items.find(item => item.video)?.video;
    const type = draft.mediaPost
      ? (draft.items.some(item => item.video) ? "reel" : "photo")
      : "match";
    setSubmitting(true);
    setProgress(draft.items.length ? 0 : null);
    try {
      const payload = JSON.stringify({
        draft: draftAction,
        publishAt,
        venue: draft.venue,
        tournament: !draft.mediaPost && draft.tournament,
        registrationINR: !draft.mediaPost && draft.tournament && draft.checkout ? Number(draft.checkout) : undefined,
        type,
        titleEn: draft.titleEn.trim(),
        titleTa: draft.titleTa.trim() || undefined,
        contentEn: draft.contentEn.trim() || undefined,
        contentTa: draft.contentTa.trim() || undefined,
        sport: draft.sport,
        districtId: draft.districtId,
        ...(draft.items.length > 0 && {
          alts: draft.items.map(item => item.alt.trim()),
          ...(video && video.subtitles.trim() && { subtitles: video.subtitles.trim() }),
          ...(video && { coverTime: video.coverTime }),
        }),
        ...(!draft.items.length && draft.mediaUrl.trim() && { mediaUrl: draft.mediaUrl.trim() }),
        ...(!draft.mediaPost && {
          matchLevel: draft.matchLevel,
          date: draft.date,
          time: draft.time,
          entryFeeEn: draft.feeEn.trim(),
          entryFeeTa: draft.feeTa.trim(),
        }),
      });
      const upload = await uploadPost(payload, draft.items, setProgress);
      setResult({ approved: upload.approved, draft: draftAction, publishAt });
      reset();
      setMediaBlocked(false);
    } catch (error) {
      const status = (error as { status?: number }).status;
      const serverMessage = error instanceof Error ? error.message : "";
      showToast({
        title: locale === "ta" ? t("common.tryAgain") : serverMessage || t("common.tryAgain"),
        variant: "error",
      });
      if (status === 413) setFormError(ta ? "கோப்புகளின் மொத்த அளவு 4 MiB-க்குள் இருக்க வேண்டும்." : "Keep the combined upload under 4 MiB.");
    } finally {
      setSubmitting(false);
      setProgress(null);
    }
  };

  if (result) {
    return (
      <section className="px-5 py-12 text-center" aria-live="polite">
        <Trophy className="mx-auto h-10 w-10 text-link" strokeWidth={1.6} />
        <h1 className="mt-4 text-lg font-semibold">
          {result.publishAt ? (ta ? "பதிவு திட்டமிடப்பட்டது" : "Post scheduled") :
            result.draft ? (ta ? "வரைவு சேமிக்கப்பட்டது" : "Draft saved") : result.approved ? t("social.publishSuccess") : t("social.publishPending")}
        </h1>
        {result.publishAt && <p className="mt-2 text-sm">
          <time dateTime={result.publishAt}>{new Date(result.publishAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</time>
          {!result.approved && <span className="block text-muted">{t("social.approvalNote")}</span>}
        </p>}
        <div className="mt-6 flex flex-col items-center gap-3">
          {(result.draft || result.publishAt) && <Link className="arena-btn" href={`/${locale}/profile`}>{t("navigation.profile")}</Link>}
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
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 id="create-post-title" className="text-xl font-semibold">{t("social.createPostTitle")}</h1>
          <p className="mt-1 text-sm text-muted">{t("social.composerIntro")}</p>
        </div>
        {status !== "idle" && status !== "unavailable" && (
          <span role="status" className="shrink-0 pt-1 text-xs text-muted">
            {status === "restored" ? (ta ? "வரைவு மீட்டெடுக்கப்பட்டது" : "Draft restored") :
              status === "saved" ? (ta ? "வரைவு சேமிக்கப்பட்டது" : "Draft saved") :
                (ta ? "சேமிக்கிறது…" : "Saving…")}
          </span>
        )}
      </div>
      {status === "unavailable" && (
        <p role="status" className="mt-2 text-xs text-muted">
          {ta ? "இந்த உலாவியில் வரைவு தானாகச் சேமிக்கப்படாது." : "Auto-save is unavailable in this browser."}
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 border-b border-line">
        <button type="button" className="feed-tab" aria-pressed={!draft.mediaPost} onClick={() => { update({ mediaPost: false }); setFormError(""); }}>{t("social.matchNotice")}</button>
        <button type="button" className="feed-tab" aria-pressed={draft.mediaPost} onClick={() => { update({ mediaPost: true }); setFormError(""); }}>{ta ? "படம் / ரீல்" : "Photo / Reel"}</button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-6">
        <ComposerMedia items={draft.items} onChange={items => { update({ items }); setFormError(""); }}
          optional={!draft.mediaPost} setBusy={setMediaBusy} setBlocked={setMediaBlocked} />
        {!draft.items.length && !draft.mediaPost && (
          <details>
            <summary className="py-2 text-sm font-medium">{t("social.fieldMedia")}</summary>
            <input type="url" aria-label={t("social.fieldMedia")} value={draft.mediaUrl} onChange={e => update({ mediaUrl: e.target.value })}
              placeholder={t("social.placeholderMedia")} className="h-11 w-full rounded-lg border border-line bg-background px-3 text-sm" />
            {/^https?:\/\//i.test(draft.mediaUrl.trim()) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.mediaUrl.trim()} alt="" className="mt-2 max-h-80 w-full rounded-lg object-contain" />
            )}
          </details>
        )}
        <div className="space-y-3">
          <label className="block text-sm font-medium">
            {t("social.fieldTitle")} <span className="text-danger">*</span>
            <input
              required
              minLength={5}
              maxLength={120}
              value={draft.titleEn}
              onChange={(event) => update({ titleEn: event.target.value })}
              placeholder={t("social.placeholderTitle")}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
          {!titleValid && draft.titleEn.length > 0 && (
            <p className="text-xs text-danger">{t("social.titleMinLength")}</p>
          )}
          <label className="block text-sm font-medium">
            {t("social.fieldTitleTa")}
            <input
              maxLength={120}
              value={draft.titleTa}
              onChange={(event) => update({ titleTa: event.target.value })}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
        </div>

        <div className="space-y-3">
          <CaptionField value={draft.contentEn} onChange={value => update({ contentEn: value })} sport={draft.sport} />
          <CaptionField value={draft.contentTa} onChange={value => update({ contentTa: value })} tamil sport={draft.sport} />
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t("social.fieldSport")}</legend>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {SPORT_IDS.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={draft.sport === item}
                onClick={() => update({ sport: item as SportId })}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
                  draft.sport === item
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

        {!draft.mediaPost && <fieldset>
          <legend className="mb-2 text-sm font-medium">{t("social.fieldLevel")}</legend>
          <div className="grid grid-cols-3 gap-2">
            {LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={draft.matchLevel === level}
                onClick={() => update({ matchLevel: level })}
                className={`min-h-11 rounded-lg border text-sm font-semibold ${
                  draft.matchLevel === level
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
            value={draft.districtId}
            onChange={(event) => update({ districtId: event.target.value })}
            className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          >
            {districts.map((district) => (
              <option key={district.id} value={district.id}>
                {district.name[locale] || district.name.en}
              </option>
            ))}
          </select>
        </label>

        {!draft.mediaPost && <>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium">
              {t("social.fieldDate")}
              <input type="date" value={draft.date} onChange={(event) => update({ date: event.target.value })}
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </label>
            <label className="block text-sm font-medium">
              {t("social.fieldTime")}
              <input type="time" value={draft.time} onChange={(event) => update({ time: event.target.value })}
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium">
              {t("social.fieldFee")}
              <input maxLength={60} value={draft.feeEn} onChange={(event) => update({ feeEn: event.target.value })}
                placeholder={t("social.placeholderFee")}
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </label>
            <label className="block text-sm font-medium">
              {t("social.fieldFeeTa")}
              <input maxLength={60} value={draft.feeTa} onChange={(event) => update({ feeTa: event.target.value })}
                className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm" />
            </label>
          </div>
        </>}


        {!draft.mediaPost && <div className="space-y-3 text-sm">
          <label>{ta ? "மைதானம் மற்றும் முகவரி" : "Venue and address"}
            <input value={draft.venue} onChange={event => update({ venue: event.target.value })} maxLength={160} className="arena-field" /></label>
          <label className="arena-row min-h-11"><input type="checkbox" checked={draft.tournament} onChange={event => update({ tournament: event.target.checked })} />
            {ta ? "தொடர் போட்டி · அணிப் பதிவு" : "Tournament · Team applications"}</label>
          {draft.tournament&&<label className="block">{ta?"சோதனைப் பதிவுக் கட்டணம் (₹) · விருப்பம்":"Test checkout amount (₹) · optional"}
            <input className="arena-field" type="number" min={50} max={100000} value={draft.checkout??""} onChange={e=>update({checkout:e.target.value})}/>
            <span className="text-xs text-muted">{ta?"சோதனை மட்டும். பணம் வசூலிக்கப்படாது.":"Test mode only. No money is collected."}</span></label>}
        </div>}
        <div className="space-y-2 text-sm">
          <label className="arena-row min-h-11 font-medium">
            <input type="checkbox" checked={scheduling} onChange={e => {
              update({ publishTime: e.target.checked ? "" : null }); setFormError("");
            }} />
            {ta ? "பின்னர் வெளியிடத் திட்டமிடு" : "Schedule for later"}
          </label>
          {scheduling && <label className="block">{ta ? "வெளியீட்டு நேரம் (உள்ளூர் நேரம்)" : "Publish at (local time)"}
            <input className="arena-field min-w-0" type="datetime-local" required name="publishTime"
              aria-describedby="publish-help" aria-invalid={formError === scheduleLabel(ta)}
              value={draft.publishTime ?? ""} onChange={e => { update({ publishTime: e.target.value }); setFormError(""); }} />
          </label>}
          <p id="publish-help" className="text-xs text-muted">{t("social.approvalNote")}</p>
          {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
        </div>

        {progress !== null && (
          <div role="status" aria-live="polite" className="space-y-1 text-xs text-link">
            <p>{ta ? `பதிவேற்றுகிறது… ${progress}%` : `Uploading… ${progress}%`}</p>
            <div className="h-1.5 overflow-hidden rounded-full bg-soft">
              <div className="h-full bg-action transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || mediaBusy || (draft.items.length > 0 && mediaBlocked)}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-action px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          <CirclePlus className="h-4 w-4" />
          {submitting && progress === null ? t("social.publishing") : scheduling ? (ta ? "பதிவைத் திட்டமிடு" : "Schedule post") : t("social.publishNotice")}
        </button>
        <button type="submit" value="draft" disabled={submitting || mediaBusy || totalSize > MEDIA_LIMIT}
          className="arena-btn w-full">{ta ? "வரைவாகச் சேமி" : "Save draft"}</button>
        {draft.items.length > 0 && mediaBlocked && !submitting && (
          <p className="text-center text-xs text-danger">
            {ta ? "மீடியோவைச் சரிசெய்த பிறகு பதிவிடவும்." : "Fix the media preview or size before publishing."}
          </p>
        )}

        {!draft.mediaPost && <p className="flex items-center justify-center gap-3 text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{t("social.fieldDistrict")}</span>
          <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{t("social.fieldDate")}</span>
        </p>}
      </form>
    </section>
  );
}
