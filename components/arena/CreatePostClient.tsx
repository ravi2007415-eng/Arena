"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarDays, CirclePlus, ImagePlus, MapPin, Trophy } from "lucide-react";
import type { MatchLevel, SportId } from "@/lib/arena-types";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { SportGlyph } from "./SportGraphics";

const LEVELS: MatchLevel[] = ["local", "district", "state"];
const LEVEL_LABEL_KEYS: Record<MatchLevel, string> = {
  local: "social.levelLocal",
  district: "social.levelDistrict",
  state: "social.levelState",
};

export function CreatePostClient() {
  const { locale, t, districts, showToast } = useArena();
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
  const [result, setResult] = useState<{ approved: boolean } | null>(null);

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
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    if (titleEn.trim().length < 5) {
      setFormError(t("social.titleMinLength"));
      return;
    }
    if (mediaUrl.trim() && !/^https?:\/\//i.test(mediaUrl.trim())) {
      setFormError(t("social.mediaUrlInvalid"));
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleEn: titleEn.trim(),
          titleTa: titleTa.trim() || undefined,
          contentEn: contentEn.trim() || undefined,
          contentTa: contentTa.trim() || undefined,
          sport,
          matchLevel,
          districtId,
          date: date || undefined,
          time: time || undefined,
          entryFeeEn: feeEn.trim() || undefined,
          entryFeeTa: feeTa.trim() || undefined,
          mediaUrl: mediaUrl.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; data?: { approved?: boolean } }
        | null;
      if (!response.ok || !payload?.ok) {
        showToast({ title: payload?.error ?? t("common.tryAgain"), variant: "error" });
        return;
      }
      setResult({ approved: Boolean(payload.data?.approved) });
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
        <Trophy className="mx-auto h-10 w-10 text-[#1F5C42]" strokeWidth={1.6} />
        <h1 className="mt-4 text-lg font-semibold">
          {result.approved ? t("social.publishSuccess") : t("social.publishPending")}
        </h1>
        <div className="mt-6 flex flex-col items-center gap-3">
          <Link
            href={`/${locale}`}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#1F5C42] px-5 text-sm font-semibold text-[#F4F1EA]"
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
      <p className="mt-1.5 text-sm text-[var(--muted)]">{t("social.composerIntro")}</p>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-6">
        <div className="space-y-3">
          <label className="block text-sm font-medium">
            {t("social.fieldTitle")} <span className="text-[#C8102E]">*</span>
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
            <p className="text-xs text-[#C8102E]">{t("social.titleMinLength")}</p>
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
                    ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                    : "border-[var(--border)] text-[var(--foreground)]"
                }`}
              >
                <SportGlyph sport={item} className="h-3.5 w-3.5" />
                {t(`sports.${item}`)}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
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
                    ? "border-[#1F5C42] bg-[#1F5C42] text-[#F4F1EA]"
                    : "border-[var(--border)]"
                }`}
              >
                {t(LEVEL_LABEL_KEYS[level])}
              </button>
            ))}
          </div>
        </fieldset>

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

        <div className="space-y-2">
          <label className="block text-sm font-medium">
            {t("social.fieldMedia")}
            <input
              type="url"
              inputMode="url"
              value={mediaUrl}
              onChange={(event) => setMediaUrl(event.target.value)}
              placeholder={t("social.placeholderMedia")}
              className="mt-1.5 h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            />
          </label>
          <p className="text-xs text-[var(--muted)]">{t("social.mediaHint")}</p>
          {mediaUrl.trim() ? (
            <div className="overflow-hidden rounded-lg border border-[var(--border)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl.trim()} alt="" className="aspect-[4/3] w-full object-cover" />
            </div>
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed border-[var(--border)] text-[var(--muted)]">
              <ImagePlus className="h-7 w-7" strokeWidth={1.5} />
            </div>
          )}
        </div>

        {formError && <p role="alert" className="text-sm text-[#C8102E]">{formError}</p>}

        <p className="text-xs text-[var(--muted)]">{t("social.approvalNote")}</p>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1F5C42] px-4 text-sm font-semibold text-[#F4F1EA] disabled:opacity-50"
        >
          <CirclePlus className="h-4 w-4" />
          {submitting ? t("social.publishing") : t("social.publishNotice")}
        </button>

        <p className="flex items-center justify-center gap-3 text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{t("social.fieldDistrict")}</span>
          <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{t("social.fieldDate")}</span>
        </p>
      </form>
    </section>
  );
}
