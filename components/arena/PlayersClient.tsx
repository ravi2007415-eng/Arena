"use client";

import React, { useMemo, useState } from "react";
import { MapPin, Phone, Plus, Search, UserCheck } from "lucide-react";
import type { SportId } from "@/lib/arena-types";
import { pickLocalized } from "@/lib/i18n";
import { SPORT_IDS } from "@/lib/sport-themes";
import { useArena } from "../ArenaProvider";
import { SocialPostCard } from "./SocialPostCard";
import { EmptyState, SportGlyph } from "./SportGraphics";

export function PlayersClient() {
  const {
    locale,
    t,
    players,
    posts,
    districts,
    hiddenPostIds,
    setComposerOpen,
  } = useArena();

  const [sport, setSport] = useState<SportId | "all">("all");
  const [district, setDistrict] = useState<string>("");
  const [query, setQuery] = useState<string>("");

  const qLower = query.trim().toLowerCase();

  const filteredPlayers = useMemo(() => {
    return players.filter((pl) => {
      if (sport !== "all" && pl.sport !== sport) return false;
      if (district && pl.districtId !== district) return false;
      if (
        qLower &&
        !`${pickLocalized(pl.name, locale)} ${pickLocalized(pl.position, locale)}`
          .toLowerCase()
          .includes(qLower)
      ) {
        return false;
      }
      return true;
    });
  }, [players, sport, district, qLower, locale]);

  const recruitmentPosts = useMemo(() => {
    return posts.filter((p) => {
      if (!p.approved || hiddenPostIds.includes(p.id)) return false;
      if (
        p.type !== "looking_for_players" &&
        p.type !== "player_available" &&
        p.type !== "tryout"
      ) {
        return false;
      }
      if (sport !== "all" && p.sport !== sport) return false;
      if (district && p.districtId !== district) return false;
      return true;
    });
  }, [posts, hiddenPostIds, sport, district]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
            <UserCheck className="h-6 w-6 text-[#2FB373]" />
            {t("social.playersTitle")}
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {t("social.suggestedPlayers")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#C8102E] px-4 text-xs font-bold text-[#F4F1EA]"
        >
          <Plus className="h-4 w-4" />
          {t("social.tabLookingPlayers")}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("common.searchPlaceholder")}
            className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-xs"
          />
        </div>

        <select
          aria-label={t("navigation.sports")}
          value={sport}
          onChange={(e) => setSport(e.target.value as SportId | "all")}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
        >
          <option value="all">{t("common.all")} {t("navigation.sports")}</option>
          {SPORT_IDS.map((s) => (
            <option key={s} value={s}>
              {t(`sports.${s}`)}
            </option>
          ))}
        </select>

        <select
          aria-label={t("social.locationLabel")}
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          className="h-10 rounded-xl border border-[var(--border)] bg-[var(--background)] px-2.5 text-xs"
        >
          <option value="">{t("social.allTamilNadu")}</option>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>
              {pickLocalized(d.name, locale)}
            </option>
          ))}
        </select>
      </div>

      {/* Available Players Grid */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">
          {t("social.availableToPlay")} ({filteredPlayers.length})
        </h2>
        {filteredPlayers.length === 0 ? (
          <EmptyState
            variant="search"
            title={t("fixtures.noResultsFound")}
            description={t("fixtures.noResultsHint")}
            actionLabel={t("common.clearAll")}
            onAction={() => {
              setSport("all");
              setDistrict("");
              setQuery("");
            }}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPlayers.map((pl) => (
              <div
                key={pl.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1F5C42] text-sm font-bold text-[#F4F1EA]">
                        {pl.initials}
                      </span>
                      <div>
                        <p className="font-bold">{pickLocalized(pl.name, locale)}</p>
                        <p className="text-xs text-[var(--muted)]">
                          {pickLocalized(pl.position, locale)}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] font-semibold">
                      <SportGlyph sport={pl.sport} className="h-3.5 w-3.5" />
                      {t(`sports.${pl.sport}`)}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-[var(--foreground)]">
                    {pickLocalized(pl.bio, locale)}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
                  <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                    <MapPin className="h-3.5 w-3.5 text-[#2FB373]" />
                    {pl.districtId} • {pickLocalized(pl.skillLevel, locale)}
                  </span>
                  {pl.contactPhone && (
                    <a
                      href={`tel:${pl.contactPhone.replace(/\s+/g, "")}`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#1F5C42] px-3 font-bold text-[#F4F1EA]"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {pl.contactPhone}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Tryouts & Squad Requests */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">
          {t("social.filterTryouts")} ({recruitmentPosts.length})
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          {recruitmentPosts.map((post) => (
            <SocialPostCard key={post.id} post={post} />
          ))}
        </div>
      </section>
    </div>
  );
}
