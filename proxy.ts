import { NextResponse, type NextRequest } from "next/server";
import { FIXTURES_SEED, TOURNAMENTS_SEED } from "./lib/arena-seed";
import { isUpcomingIST } from "./lib/date-ist";
import { SAMPLE_TOURNAMENTS } from "./lib/sample-data";

const KNOWN_FIXTURE_IDS = new Set(
  FIXTURES_SEED.filter((f) => f.status !== "rejected").map((f) => f.id)
);

const KNOWN_TOURNAMENT_IDS = new Set(
  TOURNAMENTS_SEED.map((t) => t.id)
);

const KNOWN_LEGACY_TOURNAMENT_IDS = new Set(
  SAMPLE_TOURNAMENTS.filter(
    (t) => t.status === "approved" && isUpcomingIST(t.start_date)
  ).map((t) => t.id)
);

function brandedNotFoundResponse(locale: "en" | "ta" = "en") {
  const heading =
    locale === "ta"
      ? "இந்தப் போட்டி அறிவிப்பு இல்லை"
      : "This fixture doesn't exist";
  const subtitle =
    locale === "ta"
      ? "போட்டி முடிந்திருக்கலாம் அல்லது நீக்கப்பட்டிருக்கலாம்."
      : "The tournament or fixture may have finished, been removed, or moved.";
  const homeLabel = locale === "ta" ? "முகப்புக்குத் திரும்பு" : "Back to Home";
  const searchLabel = locale === "ta" ? "போட்டிகளைத் தேடு" : "Search Fixtures";

  const html = `<!doctype html>
<html lang="${locale}" class="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Fixture Not Found | Arena</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#17191B;color:#F4F1EA;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px}
    .card{max-width:480px;width:100%;background:#1E2124;border:1px solid rgba(244,241,234,.14);border-radius:24px;padding:32px;text-align:center}
    h1{margin:8px 0;font-size:24px}
    p{color:rgba(244,241,234,.75);font-size:14px;line-height:1.5}
    .actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:20px}
    a.primary{background:#1F5C42;color:#F4F1EA;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:700;font-size:14px}
    a.secondary{border:1px solid rgba(244,241,234,.2);color:#F4F1EA;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:600;font-size:14px}
  </style>
</head>
<body>
  <main class="card">
    <p style="font-size:11px;letter-spacing:.12em;text-transform:uppercase">404 • Arena Tamil Nadu</p>
    <h1>${heading}</h1>
    <p>${subtitle}</p>
    <div class="actions">
      <a class="primary" href="/${locale}">${homeLabel}</a>
      <a class="secondary" href="/${locale}/fixtures">${searchLabel}</a>
    </div>
  </main>
</body>
</html>`;

  return new NextResponse(html, {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/admin" || pathname === "/en/admin" || pathname === "/ta/admin") {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  const fixtureMatch = pathname.match(/^\/(en|ta)\/fixtures\/([^/]+)\/?$/);
  if (fixtureMatch) {
    const loc = fixtureMatch[1] === "ta" ? "ta" : "en";
    const id = decodeURIComponent(fixtureMatch[2]);
    if (!KNOWN_FIXTURE_IDS.has(id) && !id.startsWith("fix-")) {
      return brandedNotFoundResponse(loc);
    }
  }

  const tourMatch = pathname.match(/^\/(en|ta)\/tournaments\/([^/]+)\/?$/);
  if (tourMatch) {
    const loc = tourMatch[1] === "ta" ? "ta" : "en";
    const id = decodeURIComponent(tourMatch[2]);
    if (!KNOWN_TOURNAMENT_IDS.has(id) && !id.startsWith("tour-")) {
      return brandedNotFoundResponse(loc);
    }
  }

  const legacyTourMatch = pathname.match(/^\/tournament\/([^/]+)\/?$/);
  if (legacyTourMatch) {
    const id = decodeURIComponent(legacyTourMatch[1]);
    if (!KNOWN_TOURNAMENT_IDS.has(id) && !KNOWN_LEGACY_TOURNAMENT_IDS.has(id)) {
      return brandedNotFoundResponse("en");
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin",
    "/en/admin",
    "/ta/admin",
    "/en/fixtures/:path*",
    "/ta/fixtures/:path*",
    "/en/tournaments/:path*",
    "/ta/tournaments/:path*",
    "/tournament/:path*",
  ],
};
