import type { MetadataRoute } from "next";
import { FIXTURES_SEED, TOURNAMENTS_SEED } from "@/lib/arena-seed";
import { isUpcomingIST } from "@/lib/date-ist";

function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getBaseUrl();
  const locales = ["en", "ta"];
  const paths = [
    "",
    "/home",
    "/explore",
    "/nearby",
    "/fixtures",
    "/live",
    "/calendar",
    "/sports",
    "/teams",
    "/players",
    "/tournaments",
    "/venues",
  ];

  const entries: MetadataRoute.Sitemap = [];
  for (const locale of locales) {
    for (const p of paths) {
      entries.push({
        url: `${baseUrl}/${locale}${p}`,
        changeFrequency: p === "" || p === "/live" ? "daily" : "weekly",
        priority: p === "" ? 1 : 0.7,
      });
    }
  }

  for (const fix of FIXTURES_SEED) {
    if (
      fix.approved &&
      fix.status !== "cancelled" &&
      fix.status !== "rejected" &&
      (isUpcomingIST(fix.date) || fix.status === "live")
    ) {
      entries.push({
        url: `${baseUrl}/en/fixtures/${fix.id}`,
        changeFrequency: "daily",
        priority: 0.8,
      });
    }
  }

  for (const tour of TOURNAMENTS_SEED) {
    if (tour.status !== "completed" && isUpcomingIST(tour.endDate)) {
      entries.push({
        url: `${baseUrl}/en/tournaments/${tour.id}`,
        changeFrequency: "weekly",
        priority: 0.75,
      });
    }
  }

  entries.push(
    { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/contact`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/privacy`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/terms`, changeFrequency: "monthly", priority: 0.4 }
  );
  return entries;
}
