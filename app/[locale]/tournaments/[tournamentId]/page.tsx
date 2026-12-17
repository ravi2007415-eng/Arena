import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { LoadingSkeleton } from "@/components/arena/SportGraphics";
import { TournamentDetailClient } from "@/components/arena/TournamentsClient";
import { DISTRICTS_SEED, TOURNAMENTS_SEED } from "@/lib/arena-seed";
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
  params: Promise<{ locale: string; tournamentId: string }>;
}): Promise<Metadata> {
  const { locale, tournamentId } = await params;
  const tour = TOURNAMENTS_SEED.find((t) => t.id === tournamentId);
  if (!tour) {
    return {
      title: "Tournament Not Found | Arena",
      robots: { index: false, follow: false },
    };
  }

  const loc: Locale = locale === "ta" ? "ta" : "en";
  const dist = DISTRICTS_SEED.find((d) => d.id === tour.districtId);
  const districtName = dist ? pickLocalized(dist.name, loc) : tour.districtId;
  const titleText = `${pickLocalized(tour.name, loc)} — ${tour.startDate}, ${districtName} | Arena`;
  const canonicalUrl = `${getSiteUrl()}/${loc}/tournaments/${tour.id}`;

  return {
    title: titleText,
    description: `${pickLocalized(tour.name, loc)} organized by ${pickLocalized(tour.organizerName, loc)} in ${districtName}, Tamil Nadu.`,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: titleText,
      description: `${tour.startDate} to ${tour.endDate} in ${districtName}`,
      url: canonicalUrl,
    },
  };
}

export default async function LocaleTournamentDetailPage({
  params,
}: {
  params: Promise<{ locale: string; tournamentId: string }>;
}) {
  const { locale, tournamentId } = await params;
  const tour = TOURNAMENTS_SEED.find((t) => t.id === tournamentId);
  if (!tour) {
    notFound();
  }

  const dist = DISTRICTS_SEED.find((d) => d.id === tour.districtId);
  const loc: Locale = locale === "ta" ? "ta" : "en";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: pickLocalized(tour.name, loc),
    startDate: tour.startDate,
    endDate: tour.endDate,
    url: `${getSiteUrl()}/${loc}/tournaments/${tour.id}`,
    organizer: {
      "@type": "Organization",
      name: pickLocalized(tour.organizerName, loc),
    },
    location: {
      "@type": "Place",
      name: dist ? pickLocalized(dist.name, loc) : tour.districtId,
      address: {
        "@type": "PostalAddress",
        addressLocality: dist ? pickLocalized(dist.name, loc) : tour.districtId,
        addressRegion: "Tamil Nadu",
        addressCountry: "IN",
      },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense fallback={<LoadingSkeleton count={3} />}>
        <TournamentDetailClient tournamentId={tournamentId} />
      </Suspense>
    </>
  );
}
