import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const BASE_URL = process.env.ARENA_TEST_URL ?? "http://127.0.0.1:3000";

const NAMESPACES = ["common", "navigation", "sports", "social"];

test("English and Tamil translation files have matching keys and placeholders", () => {
  for (const namespace of NAMESPACES) {
    const english = JSON.parse(fs.readFileSync(path.join(ROOT, "locales", "en", `${namespace}.json`), "utf8"));
    const tamil = JSON.parse(fs.readFileSync(path.join(ROOT, "locales", "ta", `${namespace}.json`), "utf8"));
    assert.deepEqual(Object.keys(tamil).sort(), Object.keys(english).sort(), `Key parity failed for ${namespace}`);
    for (const key of Object.keys(english)) {
      const englishVars = [...String(english[key]).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      const tamilVars = [...String(tamil[key]).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      assert.deepEqual(tamilVars, englishVars, `Placeholder parity failed for ${namespace}.${key}`);
      assert.ok(String(tamil[key]).trim(), `Empty Tamil translation: ${namespace}.${key}`);
      assert.doesNotMatch(tamil[key], /\?{3,}/, `Broken Tamil translation: ${namespace}.${key}`);
    }
  }
});

test("All supported sports have labels in both languages", () => {
  const english = JSON.parse(fs.readFileSync(path.join(ROOT, "locales", "en", "sports.json"), "utf8"));
  const tamil = JSON.parse(fs.readFileSync(path.join(ROOT, "locales", "ta", "sports.json"), "utf8"));
  for (const sport of ["volleyball", "cricket", "football", "kabaddi", "athletics", "basketball", "hockey", "tennis", "badminton", "running", "other"]) {
    assert.ok(english[sport] && tamil[sport], `Missing sport label: ${sport}`);
  }
});

test("The app has no seeded user or post records and uses the social shell", () => {
  const provider = fs.readFileSync(path.join(ROOT, "components", "ArenaProvider.tsx"), "utf8");
  const shell = fs.readFileSync(path.join(ROOT, "components", "arena", "AppShell.tsx"), "utf8");
  const home = fs.readFileSync(path.join(ROOT, "components", "arena", "SocialHomepageClient.tsx"), "utf8");
  assert.equal(fs.existsSync(path.join(ROOT, "lib", "arena-seed.ts")), false);
  assert.doesNotMatch(provider, /demo|post-live-|simulateNewPostArrival|Karthik Subramanian/i);
  assert.doesNotMatch(provider, /tournaments|referee|liveScore|followedTeamIds/i);
  for (const item of ["navigation.home", "navigation.explore", "navigation.createPost", "navigation.notifications", "navigation.profile"]) {
    assert.ok(shell.includes(item), `Missing primary navigation item: ${item}`);
  }
  assert.match(shell, /w-\[240px\]/);
  assert.match(shell, /max-w-\[470px\]/);
  assert.match(home, /noMatchNoticesDescription/);
  assert.match(home, /postFirstNotice/);
});

test("Live routes and read-only API surface render without writing data", async (t) => {
  let reachable = false;
  try {
    const response = await fetch(`${BASE_URL}/api/health`);
    reachable = response.status === 200 || response.status === 503;
  } catch {
    reachable = false;
  }
  if (!reachable) {
    t.skip(`Local server is not running at ${BASE_URL}`);
    return;
  }

  for (const route of ["/en", "/ta", "/en/reels", "/ta/reels", "/en/explore", "/ta/explore", "/en/notifications", "/en/profile", "/en/login"]) {
    const response = await fetch(`${BASE_URL}${route}`);
    assert.equal(response.status, 200, `Expected ${route} to render`);
  }

  const postsResponse = await fetch(`${BASE_URL}/api/posts`);
  assert.ok([200, 503].includes(postsResponse.status));
  const postsPayload = await postsResponse.json();
  if (postsResponse.status === 200) {
    assert.equal(postsPayload.ok, true);
    assert.ok(Array.isArray(postsPayload.data));
    assert.ok(postsPayload.data.every((post) => post.type === "match" && post.approved && !post.isDraft));
  } else {
    assert.equal(postsPayload.ok, false, "Unavailable storage must not look like a successful empty feed");
  }

  const unauthenticatedPublish = await fetch(`${BASE_URL}/api/posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-arena-role": "organizer" },
    body: JSON.stringify({ titleEn: "This should not be published" }),
  });
  assert.equal(unauthenticatedPublish.status, 401, "Client-supplied roles must not authorize publishing");

  for (const obsoleteRoute of ["/en/nearby", "/en/live", "/en/fixtures", "/en/teams", "/en/players", "/en/referee", "/en/tournaments", "/en/venues"]) {
    const response = await fetch(`${BASE_URL}${obsoleteRoute}`);
    assert.equal(response.status, 404, `Expected removed route ${obsoleteRoute} to be unavailable`);
  }

  for (const obsoleteApi of ["/api/feed", "/api/blocks"]) {
    const response = await fetch(`${BASE_URL}${obsoleteApi}`);
    assert.equal(response.status, 404, `Expected removed API ${obsoleteApi} to be unavailable`);
  }

  const methodOnlyRoute = await fetch(`${BASE_URL}/api/posts/test/react`);
  assert.equal(methodOnlyRoute.status, 405, "Expected react route to reject GET");
});
