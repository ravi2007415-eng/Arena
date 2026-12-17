import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { FixtureDetailClient } from "@/components/arena/FixtureDetailClient";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";
import { DISTRICTS_SEED, FIXTURES_SEED, VENUES_SEED } from "@/lib/arena-seed";
import { pickLocalized } from "@/lib/i18n";
import type { Locale } from "@/lib/arena-types";

export const instant = false;

function getSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ??
    "http://localhost:3000"
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; fixtureId: string }>;
}): Promise<Metadata> {
  const { locale, fixtureId } = await params;
  const fix = FIXTURES_SEED.find((f) => f.id === fixtureId);
  if (!fix || fix.status === "rejected") {
    return {
      title: "Fixture Not Found | Arena",
      robots: { index: false, follow: false },
    };
  }

  const loc: Locale = locale === "ta" ? "ta" : "en";
  const dist = DISTRICTS_SEED.find((d) => d.id === fix.districtId);
  const districtName = dist ? pickLocalized(dist.name, loc) : fix.districtId;
  const titleText = `${pickLocalized(fix.title, loc)} — ${fix.date}, ${districtName} | Arena`;
  const canonicalUrl = `${getSiteUrl()}/${loc}/fixtures/${fix.id}`;

  return {
    title: titleText,
    description: `${pickLocalized(fix.title, loc)} (${fix.format}) in ${districtName}, Tamil Nadu on ${fix.date} at ${fix.time}.`,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: titleText,
      description: `${fix.format} match in ${districtName} on ${fix.date}`,
      url: canonicalUrl,
    },
  };
}

export default async function LocaleFixtureDetailPage({
  params,
}: {
  params: Promise<{ locale: string; fixtureId: string }>;
}) {
  const { locale, fixtureId } = await params;
  const fix = FIXTURES_SEED.find((f) => f.id === fixtureId);
  if (!fix || fix.status === "rejected") {
    notFound();
  }

  const venue = VENUES_SEED.find((v) => v.id === fix.venueId);
  const dist = DISTRICTS_SEED.find((d) => d.id === fix.districtId);
  const loc: Locale = locale === "ta" ? "ta" : "en";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: pickLocalized(fix.title, loc),
    startDate: `${fix.date}T${fix.time}:00+05:30`,
    eventStatus:
      fix.status === "cancelled"
        ? "https://schema.org/EventCancelled"
        : fix.status === "postponed"
        ? "https://schema.org/EventPostponed"
        : "https://schema.org/EventScheduled",
    url: `${getSiteUrl()}/${loc}/fixtures/${fix.id}`,
    location: {
      "@type": "Place",
      name: venue ? pickLocalized(venue.name, loc) : fix.districtId,
      address: {
        "@type": "PostalAddress",
        addressLocality: dist ? pickLocalized(dist.name, loc) : fix.districtId,
        addressRegion: "Tamil Nadu",
        addressCountry: "IN",
      },
    },
    offers: {
      "@type": "Offer",
      price: pickLocalized(fix.entryFee, loc),
      priceCurrency: "INR",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense fallback={<LoadingSkeleton count={3} />}>
        <FixtureDetailClient fixtureId={fixtureId} />
      </Suspense>
    </>
  );
}
