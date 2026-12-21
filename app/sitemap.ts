import type { MetadataRoute } from "next";

function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getBaseUrl();
  const entries: MetadataRoute.Sitemap = [];
  for (const locale of ["en", "ta"]) {
    for (const path of ["", "/explore"]) {
      entries.push({
        url: `${baseUrl}/${locale}${path}`,
        changeFrequency: path ? "weekly" : "daily",
        priority: path ? 0.7 : 1,
      });
    }
  }
  for (const path of ["/about", "/contact", "/privacy", "/terms"]) {
    entries.push({ url: `${baseUrl}${path}`, changeFrequency: "monthly", priority: 0.4 });
  }
  return entries;
}
