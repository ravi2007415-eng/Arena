"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import { DISTRICT_NAMES, SPORTS } from "@/lib/constants";
import type { Tournament } from "@/lib/types";
import { validatePosterFile, validateTournamentInput } from "@/lib/validation";

const EMPTY_FORM = {
  title: "",
  sport: "Volleyball",
  category: "",
  district: "Chennai",
  venue: "",
  map_link: "",
  start_date: "",
  last_register_date: "",
  entry_fee: "",
  prize: "",
  team_size: "",
  age_limit: "",
  rules: "",
  organizer_name: "",
  phone: "",
};

function normalizeDemoPosterName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "-");
}

export function PostFormClient() {
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");

  const [authLoading] = useState(false);
  const [user] = useState<{ id: string } | null>(null);
  const [loadingNotice] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterError, setPosterError] = useState<string | null>(null);
  const [posterName, setPosterName] = useState<string | null>(null);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [existingPosterUrl] = useState<string | null>(null);

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedTournament, setSavedTournament] = useState<Tournament | null>(
    null
  );

  const handlePosterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSavedTournament(null);
    setSubmitError(null);

    const err = validatePosterFile(file);
    if (err) {
      setPosterError(err);
      setPosterFile(null);
      if (!existingPosterUrl) {
        setPosterName(null);
        setPosterPreview(null);
      }
      return;
    }

    setPosterError(null);
    if (file) {
      setPosterFile(file);
      setPosterName(file.name);
      const url = URL.createObjectURL(file);
      setPosterPreview(url);
    }
  };

  const updateField = (key: keyof typeof form, value: string) => {
    setSavedTournament(null);
    setSubmitError(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSavedTournament(null);

    if (!user) {
      setSubmitError("Sign in or connect MongoDB before publishing.");
      return;
    }

    const validation = validateTournamentInput(form);
    const nextErrors: Record<string, string> = { ...validation.errors };

    if (!posterFile && !existingPosterUrl) {
      setPosterError("Select a valid JPG, PNG, or WebP poster (max 2 MB).");
    } else if (posterFile) {
      const fileErr = validatePosterFile(posterFile);
      if (fileErr) {
        setPosterError(fileErr);
        return;
      }
    }

    if (!acceptedTerms) {
      nextErrors.terms = "You must accept Arena's Terms of Use before posting.";
    }

    setErrors(nextErrors);
    if (
      Object.keys(nextErrors).length > 0 ||
      (!posterFile && !existingPosterUrl) ||
      posterError
    ) {
      return;
    }

    setSubmitting(true);
    try {
      const finalPosterUrl = posterFile
        ? `/posters/${normalizeDemoPosterName(posterFile.name)}`
        : existingPosterUrl ?? "";

      const endpoint = editId
        ? `/api/tournaments/${editId}`
        : "/api/tournaments";
      const method = editId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          poster_url: finalPosterUrl,
          acceptedTerms,
        }),
      });

      const body = (await res.json()) as {
        tournament?: Tournament;
        error?: string;
        errors?: Record<string, string>;
      };

      if (!res.ok || !body.tournament) {
        if (body.errors) {
          setErrors(body.errors);
        }
        setSubmitError(body.error ?? "Could not submit notice.");
        return;
      }

      setSavedTournament(body.tournament);
      if (!editId) {
        setForm((prev) => ({
          ...EMPTY_FORM,
          organizer_name: prev.organizer_name,
          phone: prev.phone,
        }));
        setPosterFile(null);
        setPosterName(null);
        setPosterPreview(null);
        setAcceptedTerms(false);
      }
    } catch {
      setSubmitError("Network error while submitting notice. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 px-3 pb-6 pt-3 sm:px-4">
      <div>
        <h1 className="text-lg font-bold text-[var(--foreground)]">
          {editId ? "Edit Tournament Notice" : "Post Tournament Notice"}
        </h1>
        <p className="text-sm text-[var(--muted)]">
          New or edited notices stay hidden until Admin approves.
        </p>
      </div>

      {!authLoading && !user && (
        <div className="space-y-2.5 rounded border border-[#C8102E] bg-[#C8102E]/10 p-3.5 text-sm">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C8102E]" />
            <p className="text-[var(--foreground)]">
              Sign in as an organizer before posting or editing a tournament notice.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex h-11 items-center justify-center gap-2 rounded bg-[#C8102E] px-4 text-sm font-bold text-[#F4F1EA]"
          >
            <LogIn className="h-4 w-4" />
            Sign In / Create Account
          </Link>
        </div>
      )}

      {loadingNotice ? (
        <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--muted)]">
          Loading notice details...
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded border border-[var(--border)] bg-[var(--surface)] p-3.5"
        >
          <div>
            <label className="mb-1.5 block text-sm text-[var(--foreground)]">
              Poster Image (4:5 • JPG, PNG, WebP • Max 2 MB)
            </label>
            <label className="flex min-h-[88px] cursor-pointer flex-col items-center justify-center rounded border border-dashed border-[var(--border)] bg-[var(--background)] p-4 text-center hover:border-[#1F5C42]">
              <ImagePlus className="mb-1.5 h-6 w-6 text-[#1F5C42]" />
              <span className="text-sm text-[var(--foreground)]">
                {posterName ?? "Choose poster file"}
              </span>
              <span className="mt-0.5 text-xs text-[var(--muted)]">
                JPG, PNG, or WebP up to 2 MB
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePosterChange}
                className="hidden"
              />
            </label>
            {posterError && (
              <p className="mt-1 text-xs text-[#C8102E]">{posterError}</p>
            )}
            {posterPreview && (
              <div className="mt-2.5 overflow-hidden rounded border border-[var(--border)]">
                <div className="aspect-[4/5] max-h-72 w-full bg-[#17191B]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={posterPreview}
                    alt="Poster preview"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>
            )}
          </div>

          <Field
            label="Tournament Title"
            value={form.title}
            onChange={(v) => updateField("title", v)}
            placeholder="e.g. Madurai Open Floodlight Kabaddi Cup"
            error={errors.title}
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">
                Sport
              </label>
              <select
                value={form.sport}
                onChange={(e) => updateField("sport", e.target.value)}
                className="h-11 w-full rounded border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
              >
                {SPORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">
                District
              </label>
              <select
                value={form.district}
                onChange={(e) => updateField("district", e.target.value)}
                className="h-11 w-full rounded border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
              >
                {DISTRICT_NAMES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Field
            label="Category"
            value={form.category}
            onChange={(v) => updateField("category", v)}
            placeholder="e.g. Men Open / U-19 / 75 kg"
            error={errors.category}
          />

          <Field
            label="Venue / Ground"
            value={form.venue}
            onChange={(v) => updateField("venue", v)}
            placeholder="e.g. Anna Stadium Indoor Court"
            error={errors.venue}
          />

          <Field
            label="Google Maps Link (optional)"
            value={form.map_link}
            onChange={(v) => updateField("map_link", v)}
            placeholder="https://maps.google.com/..."
            error={errors.map_link}
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field
              label="Start Date"
              type="date"
              value={form.start_date}
              onChange={(v) => updateField("start_date", v)}
              error={errors.start_date}
            />
            <Field
              label="Last Register Date"
              type="date"
              value={form.last_register_date}
              onChange={(v) => updateField("last_register_date", v)}
              error={errors.last_register_date}
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field
              label="Entry Fee"
              value={form.entry_fee}
              onChange={(v) => updateField("entry_fee", v)}
              placeholder="₹1,000 / team"
              error={errors.entry_fee}
            />
            <Field
              label="Prize"
              value={form.prize}
              onChange={(v) => updateField("prize", v)}
              placeholder="₹25,000 + Trophy"
              error={errors.prize}
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field
              label="Team Size"
              value={form.team_size}
              onChange={(v) => updateField("team_size", v)}
              placeholder="6 + 4 Subs"
              error={errors.team_size}
            />
            <Field
              label="Age Limit"
              value={form.age_limit}
              onChange={(v) => updateField("age_limit", v)}
              placeholder="Open / U-21"
              error={errors.age_limit}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-[var(--muted)]">
              Rules &amp; Reporting Time
            </label>
            <textarea
              rows={3}
              value={form.rules}
              onChange={(e) => updateField("rules", e.target.value)}
              placeholder="ID card requirement, jersey/boot rules, knockout or league..."
              className="w-full rounded border border-[var(--border)] bg-[var(--background)] p-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field
              label="Organizer / Club"
              value={form.organizer_name}
              onChange={(v) => updateField("organizer_name", v)}
              placeholder="Vaigai Sports Club"
              error={errors.organizer_name}
            />
            <Field
              label="Contact Phone"
              value={form.phone}
              onChange={(v) => updateField("phone", v)}
              placeholder="98400 12345"
              error={errors.phone}
            />
          </div>

          <div className="space-y-1">
            <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-xs text-[var(--foreground)]">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => {
                  setSavedTournament(null);
                  setAcceptedTerms(e.target.checked);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#1F5C42]"
              />
              <span>
                I accept Arena&apos;s{" "}
                <Link href="/terms" className="underline">
                  Terms of Use &amp; Community Guidelines
                </Link>{" "}
                (accurate event info only; no spam, fake fees, or abusive content).
              </span>
            </label>
            {errors.terms && (
              <p className="text-xs text-[#C8102E]">{errors.terms}</p>
            )}
          </div>

          {submitError && (
            <div className="flex items-start gap-2 rounded border border-[#C8102E] bg-[#C8102E]/10 p-3 text-sm text-[var(--foreground)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C8102E]" />
              <span>{submitError}</span>
            </div>
          )}

          {savedTournament && (
            <div className="space-y-2 rounded border border-[#1F5C42] bg-[#1F5C42]/20 p-3 text-sm text-[var(--foreground)]">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {editId
                    ? "Notice updated! Status reset to Pending until Admin re-approves."
                    : "Notice submitted! It is currently Pending and hidden until Admin approves."}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center rounded border border-[var(--border)] bg-[var(--background)] px-3 text-xs text-[var(--foreground)]"
                >
                  View My Notices
                </Link>
                <Link
                  href={`/tournament/${savedTournament.id}`}
                  className="inline-flex h-11 items-center rounded bg-[#1F5C42] px-3 text-xs text-[#F4F1EA]"
                >
                  Preview Notice
                </Link>
              </div>
            </div>
          )}

          {user ? (
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded bg-[#C8102E] text-sm font-bold text-[#F4F1EA] transition hover:opacity-90 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting
                ? "Uploading & Saving..."
                : editId
                ? "Update Notice (Pending Review)"
                : "Submit Notice for Approval"}
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded bg-[#C8102E] text-sm font-bold text-[#F4F1EA] transition hover:opacity-90"
            >
              <LogIn className="h-4 w-4" />
              Sign In to Submit Notice
            </Link>
          )}
        </form>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  error?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs text-[var(--muted)]">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded border border-[var(--border)] bg-[var(--background)] px-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[#1F5C42]"
      />
      {error && <p className="mt-1 text-xs text-[#C8102E]">{error}</p>}
    </div>
  );
}
