// Exercise the production build using a new local database and an ephemeral port.
// No production URL, database name, credentials or push destination are accepted.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:net";
import { MongoClient } from "mongodb";
import { generateVAPIDKeys } from "web-push";

const host = "127.0.0.1";
const port = Number(process.env.ARENA_TEST_MONGO_PORT ?? 27017);
assert.ok(Number.isInteger(port) && port >= 1 && port <= 65535);
const uri = `mongodb://${host}:${port}/?directConnection=true`;
const dbName = `arena_test_${randomUUID()}`;
const mongo = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
const keys = generateVAPIDKeys();
const secret = () => randomBytes(32).toString("hex");
const env = {
  ...process.env, NODE_ENV: "production", MONGODB_URI: uri, MONGODB_DB: dbName,
  ARENA_SESSION_SECRET: secret(), CRON_SECRET: secret(), NEXT_TELEMETRY_DISABLED: "1",
  VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey, VAPID_SUBJECT: "mailto:qa@example.test",
};

const routes = [];
for (const file of readdirSync("app/api", { recursive: true })) {
  if (!file.endsWith("route.ts") || file.includes("...")) continue;
  const path = "/api/" + file.replaceAll("\\", "/").replace(/\/route\.ts$/, "");
  const source = readFileSync(`app/api/${file}`, "utf8");
  for (const [, method] of source.matchAll(/export (?:async function|function|const) (GET|POST|DELETE|PATCH|PUT)\b/g)) {
    routes.push({ key: `${method} ${path}`, pattern: new RegExp(`^${method} ${path.replace(/\[\w+\]/g, "[^/]+")}$`) });
  }
}
const covered = new Set();
let origin;
function session() {
  let cookie = "";
  return async (method, path, data, status = 200, headers = {}) => {
    const multipart = data instanceof FormData;
    const url = new URL(`/api/${path}`, origin);
    const response = await fetch(url, {
      method, redirect: "error", signal: AbortSignal.timeout(15000),
      headers: { cookie, ...(!multipart && data ? { "Content-Type": "application/json" } : {}), ...headers },
      body: multipart ? data : JSON.stringify(data),
    });
    const key = `${method} ${url.pathname}`;
    assert.equal(response.status, status, `${key}: expected ${status}, received ${response.status}`);
    const next = response.headers.getSetCookie().find(value => value.startsWith("arena_session="));
    if (next) cookie = next.split(";")[0];
    if (response.ok) {
      const route = routes.find(r => r.pattern.test(key));
      assert.ok(route, `Unknown route ${key}`);
      covered.add(route.key);
    }
    const type = response.headers.get("content-type");
    if (!type && path.endsWith("/media") && status === 404) return;
    if (type.startsWith("text/event-stream")) {
      const reader = response.body.getReader();
      try {
        let text = "";
        while (!text.includes("\n\n")) {
          const chunk = await reader.read();
          assert.ok(!chunk.done);
          text += new TextDecoder().decode(chunk.value);
        }
        assert.match(text, /event: ready/);
      } finally { await reader.cancel(); }
      return;
    }
    if (type.startsWith("image/")) return Buffer.from(await response.arrayBuffer());
    assert.match(type, /application\/json/, key);
    const json = await response.json();
    if (path !== "health") assert.equal(json.ok, response.ok, key);
    return json;
  };
}

const image = readFileSync("public/sports/cricket.webp");
function upload(fields, bytes = image, type = "image/webp") {
  const form = new FormData();
  form.append("post", JSON.stringify(fields));
  form.append("file", new Blob([bytes], { type }), type === "image/webp" ? "cover.webp" : "one.webm");
  return form;
}

async function check() {
  const guest = session();
  assert.equal((await guest("GET", "health")).databaseReady, true);
  await guest("GET", "unknown", undefined, 404);
  await guest("GET", "sports", undefined, 401);
  await guest("POST", "auth/login", { email: 123, password: "invalid" }, 400);
  await guest("POST", "account/delete-request", { identifier: {} }, 400);
  await guest("POST", "contact", { message: [] }, 400);
  await guest("POST", "reports", { fixtureId: "missing", reasonEn: {} }, 400);
  const signups = await Promise.all(["A", "B"].map(async suffix => {
    const call = session();
    const credentials = { email: `player${suffix}@example.test`, password: secret(), displayName: `Test Player ${suffix}` };
    const { user } = await call("POST", "auth/register", { ...credentials, role: "admin", verified: true }, 201);
    return { call, credentials, user };
  }));
  assert.deepEqual(signups.map(s => s.user.role).sort(), ["admin", "organizer"]);
  const { call: admin, user: owner } = signups.find(s => s.user.role === "admin");
  const { call: player, user, credentials } = signups.find(s => s.user.role === "organizer");
  await player("GET", "admin/overview", undefined, 403);
  await player("POST", "follows", { targetId: owner.userId, action: "invalid" }, 400);
  await player("POST", "account/password", { currentPassword: {}, newPassword: [] }, 400);
  await player("PATCH", "profile/me", { username: "team_player", bio: "Cricket" });
  assert.equal((await player("GET", "profile/me")).profile.bio, "Cricket");
  const { avatarUrl } = await player("POST", "profile/me", upload({}));
  assert.ok((await admin("GET", avatarUrl.slice(5))).length > 0);
  assert.equal((await admin("GET", "users/search?q=team_player")).data[0].id, user.userId);
  await admin("PATCH", `admin/users/${user.userId}`, { verified: true });
  assert.equal((await admin("GET", "people/@team_player")).profile.verified, true);
  assert.equal((await guest("GET", "people/%40team_player")).profile.id, user.userId);
  await player("PATCH", "profile/me", { private: true });
  assert.equal((await admin("POST", "follows", { targetId: user.userId, action: "follow" })).requested, true);
  await player("PATCH", `people/${owner.userId}`, { action: "accept" });
  assert.deepEqual((await admin("GET", "social/state")).followedIds, [user.userId]);
  await player("PATCH", "profile/me", { private: false });

  const fields = { titleEn: "Cricket match", sport: "cricket", districtId: "chennai" };
  const { data: post } = await player("POST", "posts", upload(fields), 201);
  const path = `posts/${post.id}`;
  await guest("GET", `${path}/media`, undefined, 404);
  assert.equal((await admin("GET", "admin/overview")).pendingPosts[0].id, post.id);
  await admin("PATCH", `admin/${path}`, { action: "approve" });
  assert.equal((await guest("GET", path)).data.approved, true);
  assert.deepEqual(await guest("GET", `${path}/media`), image);
  assert.equal((await admin("GET", "posts?type=feed&following=1")).data[0].id, post.id);
  for (let i = 0; i < 2; i++) assert.equal((await admin("POST", `${path}/react`, { action: "like" })).count, 1);
  const { comment } = await admin("POST", `${path}/comment`, { content: "Ready to play" }, 201);
  await admin("PATCH", `${path}/comment`, { action: "edit", id: comment.id, content: "Ready now" });
  assert.equal((await player("GET", `${path}/comment`)).data[0].content.en, "Ready now");
  await admin("POST", "saved", { itemId: post.id, action: "save" });
  assert.deepEqual((await admin("GET", "saved")).items, [post.id]);
  await admin("POST", "posts/hide", { postId: post.id, action: "hide" });
  assert.equal((await admin("GET", "posts?type=feed")).data.some(p => p.id === post.id), false);
  await admin("POST", "posts/hide", { postId: post.id, action: "undo" });
  assert.equal((await admin("GET", "posts?type=feed")).data.some(p => p.id === post.id), true);
  await admin("PATCH", "profile/me/saved", { itemId: post.id, collectionName: "Favorites" });
  const favorites = await admin("GET", "profile/me/saved?collection=Favorites");
  assert.equal(favorites.data[0].id, post.id);
  assert.ok(favorites.collections.includes("Favorites"));
  const analytics = await player("GET", "profile/me/analytics?days=30");
  assert.equal(analytics.total, 1);
  assert.equal(analytics.totals.likes, 1);
  assert.equal(analytics.totals.saves, 1);
  const pins = await player("PATCH", "profile/me/pins", { postId: post.id, pin: true });
  assert.equal(pins.pinnedPosts[0].id, post.id);
  assert.equal((await admin("GET", `people/${user.userId}`)).pinnedPosts[0].id, post.id);
  const report = await admin("POST", "reports", { fixtureId: post.id, reasonEn: "Check schedule" }, 201);
  assert.equal((await admin("GET", "reports")).data[0].id, report.id);
  await admin("PATCH", `admin/reports/${report.id}`, { status: "resolved" });
  const story = (await player("POST", "stories", { text: "Match day" }, 201)).data;
  assert.equal((await admin("GET", "stories")).data[0].id, story.id);
  await admin("POST", `stories/${story.id}/view`, {});
  assert.equal((await player("PATCH", "stories", { id: story.id, highlight: true })).viewers[0].id, owner.userId);
  const pollStory = (await admin("POST", "stories", { poll: { question: "Who wins?", options: ["A", "B"] } }, 201)).data;
  const voted = await player("POST", `stories/${pollStory.id}/vote`, { choice: 1 });
  assert.deepEqual(voted.poll.counts, [0, 1]);
  assert.equal(voted.poll.myVote, 1);
  const archiveStory = (await admin("POST", "stories", upload({ text: "Archive day" }), 201)).data;
  await mongo.db(dbName).collection("stories").updateOne({ id: archiveStory.id },
    { $set: { expiresAt: new Date(Date.now() - 1000).toISOString() } });
  assert.ok((await admin("GET", `stories/${archiveStory.id}/archive`)).length > 0);

  // A single solid blue 16x16 VP8 frame, generated with FFmpeg's color source.
  const frame = Buffer.from("GkXfowEAAAAAAAAfQoaBAUL3gQFC8oEEQvOBCEKChHdlYm1Ch4ECQoWBAhhTgGcB/////////xFNm3RALE27i1OrhBVJqWZTrIHlTbuMU6uEFlSua1OsggERTbuMU6uEElTDZ1OsggFY7AEAAAAAAACqAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmAQAAAAAAACAq17GDD0JATYCETGF2ZldBhExhdmbsAQAAAAAAAAIAABZUrmsBAAAAAAAAO64BAAAAAAAAMteBAXPFgQGcgQAitZyDdW5khoVWX1ZQOIOBASPjg4Q7msoA4AEAAAAAAAAGsIEQuoEQElTDZwEAAAAAAAA6c3MBAAAAAAAAMGPAAQAAAAAAAARjxYEBZ8gBAAAAAAAAGEWjh0VOQ09ERVJEh4tMYXZjIGxpYnZweB9DtnUBAAAAAAAAQueBAKO9gQAAgLACAJ0BKhAAEAAARwiFhYiZhIgCAgJ1qgP4Agz9+wD+/00S//xKp/Eqn8Sqf/Eqn/0Yfww/hh/eEA==", "base64");
  const reel = (await admin("POST", "posts", upload({ ...fields, type: "reel" }, frame, "video/webm"), 201)).data;
  assert.equal((await player("POST", `posts/${reel.id}`, {})).views, 1);
  await admin("PATCH", `posts/${reel.id}`, { action: "archive" });
  await admin("DELETE", `posts/${reel.id}`);
  await admin("GET", `posts/${reel.id}`, undefined, 404);

  const thread = (await admin("POST", "messages/conversations", { targetId: user.userId }, 201)).data;
  const chat = `messages/conversations/${thread.id}`;
  await player("GET", `messages/stream?conversation=${thread.id}`);
  await admin("PATCH", chat, {});
  assert.equal((await player("GET", chat)).typing, true);
  await admin("POST", chat, { text: "See you there" }, 201);
  assert.equal((await player("GET", "messages/conversations")).data[0].id, thread.id);
  assert.equal((await player("GET", chat)).data[0].text, "See you there");
  const found = await player("POST", `${chat}/search`, { q: "See you" });
  assert.equal(found.data[0].text, "See you there");
  await player("PATCH", "settings", { allowMessages: "nobody" });
  assert.equal((await player("GET", "settings")).settings.allowMessages, "nobody");
  await admin("POST", "messages/conversations", { targetId: user.userId }, 403);
  await admin("POST", chat, { text: "Blocked" }, 403);
  const start = new Date(Date.now() + (330 + 30) * 60000).toISOString();
  const match = (await admin("POST", "posts", { ...fields, date: start.slice(0, 10), time: start.slice(11, 16) }, 201)).data;
  for (const action of ["join", "remind"]) await player("POST", "sports", { action, postId: match.id });
  assert.equal((await player("GET", `sports?postId=${match.id}`)).reminder, true);
  await guest("GET", "reminders", undefined, 401);
  for (let i = 0; i < 2; i++) await guest("GET", "reminders", undefined, 200, { Authorization: `Bearer ${env.CRON_SECRET}` });
  assert.equal((await player("GET", "notifications")).data.filter(n => n.type === "reminder").length, 1);
  await player("PATCH", "notifications", { id: [] }, 400);
  assert.ok((await player("GET", "activity")).alerts > 0);
  await player("PATCH", "notifications", {});
  assert.equal((await player("GET", "activity")).alerts, 0);
  await player("POST", "activity", { endpoint: "https://fcm.googleapis.com/fcm/send/local-test", remove: true });
  const contact = await player("POST", "contact", { name: "Test Player", contact: credentials.email, message: "Check my profile" }, 201);
  const request = await guest("POST", "account/delete-request", { identifier: credentials.email }, 201);
  await guest("GET", "admin/support", undefined, 403);
  await player("GET", "admin/support", undefined, 403);
  await player("PATCH", "admin/support", { id: contact.referenceId, kind: "contact" }, 403);
  const inbox = await admin("GET", "admin/support");
  assert.equal(inbox.contacts[0].id, contact.referenceId);
  assert.equal(inbox.deletions[0].id, request.id);
  await admin("PATCH", "admin/support", { id: request.id, kind: "deletion" });
  await admin("PATCH", "admin/support", { id: request.id, kind: "deletion" });
  assert.equal((await admin("GET", "admin/support")).deletions.length, 0);
  assert.equal((await player("GET", "auth/me")).user.userId, user.userId);
  const password = secret();
  await player("POST", "account/password", { currentPassword: credentials.password, newPassword: password, confirmPassword: password });
  await player("POST", "auth/logout", {});
  assert.equal((await player("GET", "auth/me")).user, null);
  await player("POST", "auth/login", { email: credentials.email, password });
  await player("DELETE", "account", { password, confirm: "DELETE" });
  assert.equal((await player("GET", "auth/me")).user, null);
  await admin("GET", path, undefined, 404);
  assert.equal((await admin("GET", "admin/support")).contacts.length, 0);
  assert.deepEqual(routes.filter(route => !covered.has(route.key)).map(r => r.key), []);
  console.log(`Passed ${covered.size}/${routes.length} API methods against isolated MongoDB.`);
}

let server, connected = false;
try {
  await mongo.connect();
  connected = true;
  execFileSync(process.execPath, ["scripts/setup-local-db.mjs"], { env, stdio: "inherit" });
  const socket = createServer().listen(0, host);
  await once(socket, "listening");
  const httpPort = socket.address().port;
  origin = `http://${host}:${httpPort}`;
  await new Promise(resolve => socket.close(resolve));
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", host, "-p", String(httpPort)],
    { env, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Server startup timed out")), 30000);
    server.stdout.on("data", chunk => {
      if (/ready/i.test(chunk)) { clearTimeout(timer); resolve(); }
    });
    server.once("exit", () => { clearTimeout(timer); reject(Error("Build the app before running test:api")); });
  });
  await check();
} finally {
  server?.kill();
  try { if (connected) await mongo.db(dbName).dropDatabase(); }
  finally { await mongo.close(); }
}
