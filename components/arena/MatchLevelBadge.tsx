"use client";

import type { MatchLevel } from "@/lib/arena-types";
import { useArena } from "../ArenaProvider";

export function MatchLevelBadge({ level }: { level: MatchLevel }) {
  const { t } = useArena();

  if (level === "state") {
    return (
      <span className="inline-flex items-center rounded-full border border-[#C8102E]/45 bg-[#C8102E]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#C8102E]">
        {t("social.levelState")}
      </span>
    );
  }

  if (level === "district") {
    return (
      <span className="inline-flex items-center rounded-full border border-sky-500/45 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-400">
        {t("social.levelDistrict")}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-full border border-[#2FB373]/45 bg-[#2FB373]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#2FB373]">
      {t("social.levelLocal")}
    </span>
  );
}
