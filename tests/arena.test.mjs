import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const BASE_URL = process.env.ARENA_TEST_URL ?? "http://127.0.0.1:3000";

const NAMESPACES = [
  "common",
  "navigation",
  "fixtures",
  "sports",
  "teams",
  "tournaments",
  "notifications",
  "validation",
  "admin",
  "social",
];

test("English and Tamil translation files have 100% key and placeholder parity", () => {
  for (const ns of NAMESPACES) {
    const enPath = path.join(ROOT, "locales", "en", `${ns}.json`);
    const taPath = path.join(ROOT, "locales", "ta", `${ns}.json`);
    assert.ok(fs.existsSync(enPath), `Missing en/${ns}.json`);
    assert.ok(fs.existsSync(taPath), `Missing ta/${ns}.json`);

    const enJson = JSON.parse(fs.readFileSync(enPath, "utf8"));
    const taJson = JSON.parse(fs.readFileSync(taPath, "utf8"));

    const enKeys = Object.keys(enJson);
    const taKeys = Object.keys(taJson);

    for (const key of enKeys) {
      assert.ok(key in taJson, `Missing Tamil translation key: ${ns}.${key}`);
      assert.ok(
        String(taJson[key]).trim().length > 0,
        `Empty Tamil translation value: ${ns}.${key}`
      );
      const enVars = [...String(enJson[key]).matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .sort();
      const taVars = [...String(taJson[key]).matchAll(/\{(\w+)\}/g)]
        .map((m) => m[1])
        .sort();
      assert.deepEqual(
        taVars,
        enVars,
        `Interpolation placeholder mismatch in ${ns}.${key}`
      );
    }

    for (const key of taKeys) {
      assert.ok(key in enJson, `Unused extra key in Tamil locale: ${ns}.${key}`);
    }
  }
});

test("All 11 sports have English and Tamil labels and descriptions", () => {
  const enSports = JSON.parse(
    fs.readFileSync(path.join(ROOT, "locales", "en", "sports.json"), "utf8")
  );
  const taSports = JSON.parse(
    fs.readFileSync(path.join(ROOT, "locales", "ta", "sports.json"), "utf8")
  );
  const required = [
    "volleyball",
    "cricket",
    "football",
    "kabaddi",
    "athletics",
    "basketball",
    "hockey",
    "tennis",
    "badminton",
    "running",
    "other",
  ];
  for (const sport of required) {
    assert.ok(enSports[sport], `Missing English sport name: ${sport}`);
    assert.ok(taSports[sport], `Missing Tamil sport name: ${sport}`);
    assert.ok(enSports[`${sport}Desc`], `Missing English description: ${sport}`);
    assert.ok(taSports[`${sport}Desc`], `Missing Tamil description: ${sport}`);
  }
});

test("Prisma schema includes all 20 required domain models", () => {
  const schema = fs.readFileSync(
    path.join(ROOT, "prisma", "schema.prisma"),
    "utf8"
  );
  const models = [
    "Role",
    "User",
    "Sport",
    "District",
    "Venue",
    "Team",
    "Player",
    "Tournament",
    "Fixture",
    "Score",
    "FixtureEvent",
    "Standing",
    "SavedFixture",
    "FollowedTeam",
    "FollowedSport",
    "Notification",
    "Reminder",
    "FixtureSubmission",
    "MediaAsset",
    "AuditLog",
    "Post",
    "Comment",
    "Reaction",
    "SavedPost",
    "Follow",
    "Report",
  ];
  for (const model of models) {
    assert.ok(
      schema.includes(`model ${model} {`),
      `Missing Prisma model: ${model}`
    );
  }
});

test("Live server routes, Tamil search, RBAC fixture workflow, and demo reset", async (t) => {
  let reachable = false;
  try {
    const probe = await fetch(`${BASE_URL}/api/health`);
    reachable = probe.ok;
  } catch {
    reachable = false;
  }

  if (!reachable) {
    t.skip(`Dev/prod server not running at ${BASE_URL}`);
    return;
  }

  // 1. Verify /api/health reports MongoDB readiness and localized HTML routes render cleanly
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.databaseProvider, "mongodb");

  const routes = [
    "/en",
    "/ta",
    "/en/home",
    "/ta/home",
    "/en/explore",
    "/en/nearby",
    "/en/players",
    "/en/fixtures",
    "/ta/fixtures",
    "/en/live",
    "/en/live/fix-erode-volleyball-live",
    "/en/calendar",
    "/en/sports",
    "/en/sports/volleyball",
    "/en/teams",
    "/en/tournaments",
    "/en/venues",
    "/en/saved",
    "/en/notifications",
    "/en/profile",
    "/en/organizer",
    "/en/referee",
    "/en/admin",
  ];

  for (const route of routes) {
    const res = await fetch(`${BASE_URL}${route}`);
    assert.equal(res.status, 200, `Expected HTTP 200 for ${route}`);
  }

  // 2. Search in English and Tamil via /api/fixtures
  const erodeRes = await fetch(`${BASE_URL}/api/fixtures?q=Erode`);
  const erodeJson = await erodeRes.json();
  assert.equal(erodeJson.ok, true);
  assert.ok(
    erodeJson.data.some((f) => f.id === "fix-erode-volleyball-live"),
    "Expected Erode Spikers fixture in search results"
  );

  const tamilRes = await fetch(
    `${BASE_URL}/api/fixtures?q=${encodeURIComponent("ஈரோடு")}`
  );
  const tamilJson = await tamilRes.json();
  assert.equal(tamilJson.ok, true);
  assert.ok(
    tamilJson.data.some((f) => f.id === "fix-erode-volleyball-live"),
    "Expected Tamil search query ஈரோடு to match Erode fixture"
  );

  // 3. RBAC enforcement on POST /api/fixtures
  const viewerAttempt = await fetch(`${BASE_URL}/api/fixtures`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-arena-role": "viewer",
    },
    body: JSON.stringify({}),
  });
  assert.equal(viewerAttempt.status, 403);

  // 4. Organizer creates fixture -> stored pending (unapproved)
  const createRes = await fetch(`${BASE_URL}/api/fixtures`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-arena-role": "organizer",
    },
    body: JSON.stringify({
      sport: "volleyball",
      tournamentId: "tour-kongu-volley-2026",
      homeTeamId: "team-erode-spikers",
      awayTeamId: "team-chennai-smashers",
      titleEn: "Integration Test Cup",
      date: "2027-02-10",
      time: "18:30",
      venueId: "venue-voc-erode",
      districtId: "erode",
      format: "6v6",
      entryFee: "₹500",
      contactPhone: "9842233445",
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.data.approved, false);
  assert.equal(created.data.status, "pending");

  // 5. Admin approves fixture
  const approveRes = await fetch(
    `${BASE_URL}/api/fixtures/${created.data.id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-arena-role": "admin",
      },
      body: JSON.stringify({ approved: true, status: "upcoming" }),
    }
  );
  assert.equal(approveRes.status, 200);
  const approved = await approveRes.json();
  assert.equal(approved.data.approved, true);

  // 6. Referee updates live score
  const liveRes = await fetch(
    `${BASE_URL}/api/fixtures/${created.data.id}/live`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-arena-role": "referee",
      },
      body: JSON.stringify({
        homeDelta: 1,
        labelEn: "Point to home",
        side: "home",
      }),
    }
  );
  assert.equal(liveRes.status, 200);
  const liveUpdated = await liveRes.json();
  assert.equal(liveUpdated.data.liveScore.homeScore, 1);

  // 7. Social feed endpoints: GET /api/posts, /api/players, react, comment, RBAC POST
  const postsRes = await fetch(`${BASE_URL}/api/posts`);
  assert.equal(postsRes.status, 200);
  const postsJson = await postsRes.json();
  assert.equal(postsJson.ok, true);
  assert.ok(postsJson.data.length >= 6, "Expected seeded social posts");

  const playersRes = await fetch(`${BASE_URL}/api/players`);
  assert.equal(playersRes.status, 200);
  const playersJson = await playersRes.json();
  assert.equal(playersJson.ok, true);
  assert.ok(playersJson.data.length >= 4, "Expected seeded players");

  const targetPostId = postsJson.data[0].id;
  const reactRes = await fetch(`${BASE_URL}/api/posts/${targetPostId}/react`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "interested" }),
  });
  assert.equal(reactRes.status, 200);

  const commentRes = await fetch(`${BASE_URL}/api/posts/${targetPostId}/comment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: "See you at the court!", authorName: "Tester" }),
  });
  assert.equal(commentRes.status, 201);

  const blockedPostRes = await fetch(`${BASE_URL}/api/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-arena-role": "viewer" },
    body: JSON.stringify({ titleEn: "Blocked Viewer Post", sport: "cricket", districtId: "chennai" }),
  });
  assert.equal(blockedPostRes.status, 403);

  const playerPostRes = await fetch(`${BASE_URL}/api/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-arena-role": "player" },
    body: JSON.stringify({
      type: "looking_for_players",
      sport: "cricket",
      matchLevel: "local",
      districtId: "chennai",
      titleEn: "Need Wicketkeeper in Mylapore",
      contentEn: "Morning practice match at 6 AM.",
    }),
  });
  assert.equal(playerPostRes.status, 201);

  // 8. Verify SEO endpoints, branded 404 for unknown fixture, and persistence APIs
  for (const seoPath of ["/robots.txt", "/sitemap.xml", "/opengraph-image", "/apple-icon", "/offline"]) {
    const res = await fetch(`${BASE_URL}${seoPath}`);
    assert.equal(res.status, 200, `Expected HTTP 200 for ${seoPath}`);
  }
  const missingFixtureRes = await fetch(`${BASE_URL}/en/fixtures/unknown-fixture-999`);
  assert.equal(missingFixtureRes.status, 404, "Unknown fixture should return HTTP 404");

  const contactRes = await fetch(`${BASE_URL}/api/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Karthik",
      contact: "karthik@example.com",
      topic: "Organizer verification",
      message: "Verifying district club registration schedule.",
    }),
  });
  assert.equal(contactRes.status, 201);

  const reportRes = await fetch(`${BASE_URL}/api/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fixtureId: "fix-erode-volleyball-live",
      reasonEn: "Wrong dates, venue, or entry fee",
      notes: "Automated test verification report",
    }),
  });
  assert.equal(reportRes.status, 201);

  const delReqRes = await fetch(`${BASE_URL}/api/account/delete-request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: "tester@example.com",
      reason: "Test cleanup",
      source: "web",
    }),
  });
  assert.equal(delReqRes.status, 201);

  // 9. Reset demo store restores baseline
  const resetRes = await fetch(`${BASE_URL}/api/demo/reset`, {
    method: "POST",
  });
  assert.equal(resetRes.status, 200);
});
