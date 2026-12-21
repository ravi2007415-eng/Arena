import type { MetadataRoute } from "next";

function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/en", "/ta", "/en/explore", "/ta/explore", "/about", "/contact", "/privacy", "/terms"],
        disallow: ["/admin", "/en/admin", "/ta/admin", "/api/", "/en/profile", "/ta/profile", "/en/post", "/ta/post", "/delete-account"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
