import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import net from "node:net";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { MongoClient } from "mongodb";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const { loadEnvConfig } = require("@next/env");
loadEnvConfig(ROOT);

const testUri = process.env.ARENA_TEST_MONGODB_URI?.trim();
const testDbName = process.env.ARENA_TEST_MONGODB_DB?.trim();
const productionDbName = process.env.MONGODB_DB?.trim();
const testDbIsolated = Boolean(
  testUri &&
  testDbName &&
  /test/i.test(testDbName) &&
  testDbName !== productionDbName
);
const skipReason = !testUri || !testDbName
  ? "Set ARENA_TEST_MONGODB_URI and ARENA_TEST_MONGODB_DB for isolated MongoDB integration tests."
  : !testDbIsolated
    ? "The integration database must have a test name and differ from MONGODB_DB."
    : false;

const nextBin = require.resolve("next/dist/bin/next");

async function availablePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function startApp(port, mongoUri, dbName, sessionSecret) {
  const child = spawn(
    process.execPath,
    [nextBin, "dev", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        NODE_ENV: "development",
        MONGODB_URI: mongoUri,
        MONGODB_DB: dbName,
        ARENA_SESSION_SECRET: sessionSecret,
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: "ignore",
      windowsHide: true,
    }
  );
  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error("The isolated integration server did not start.");
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.status === 200 || response.status === 503) return { child, baseUrl };
    } catch {
      // Wait for the local test server to finish starting.
    }
    await delay(500);
  }
  await stopApp(child);
  throw new Error("The isolated integration server did not become ready.");
}

async function stopApp(child) {
  if (!child || child.exitCode !== null) return;
  child.kill("SIGTERM");
  await Promise.race([
    new Promise((resolve) => child.once("exit", resolve)),
    delay(8000),
  ]);
  if (child.exitCode === null) child.kill("SIGKILL");
}

function sessionCookie(response) {
  const headers = response.headers.getSetCookie?.() ?? [response.headers.get("set-cookie") ?? ""];
  const header = headers.find((value) => value.startsWith("arena_session="));
  return header?.split(";", 1)[0] ?? "";
}

test("auth and health fail closed when MongoDB is unavailable", async () => {
  const port = await availablePort();
  const sessionSecret = randomBytes(32).toString("base64url");
  const app = await startApp(
    port,
    "mongodb://127.0.0.1:1/arena_unavailable_test",
    "arena_unavailable_test",
    sessionSecret
  );

  try {
    const healthResponse = await fetch(`${app.baseUrl}/api/health`);
    assert.equal(healthResponse.status, 503);
    const health = await healthResponse.json();
    assert.equal(health.databaseProvider, "mongodb");
    assert.equal(health.databaseConnected, false);
    assert.equal(health.databaseReady, false);

    await Promise.all(["posts?type=feed&matches=1&discover=1", "stories"].map(async path => {
      const response = await fetch(`${app.baseUrl}/api/${path}`);
      assert.equal(response.status, 503);
      assert.match(response.headers.get("cache-control"), /no-store/);
      assert.ok(Number(response.headers.get("retry-after")) > 0);
      const payload = await response.json();
      assert.equal(payload.ok, false);
      assert.equal(payload.data, undefined);
      assert.doesNotMatch(payload.error, /mongodb:|127\.0\.0\.1/i);
    }));

    const logout = await fetch(`${app.baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: "arena_session=invalid-test-cookie" },
    });
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get("set-cookie") ?? "", /Max-Age=0/i);
    assert.match(logout.headers.get("set-cookie") ?? "", /HttpOnly/i);

    const credentials = {
      email: `arena-down-${randomUUID()}@example.test`,
      password: `Arena-test-${randomBytes(12).toString("hex")}`,
    };
    const signup = await fetch(`${app.baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
    assert.equal(signup.status, 503);
    assert.equal(signup.headers.get("set-cookie"), null);

    const login = await fetch(`${app.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    });
    assert.equal(login.status, 503);
    assert.equal(login.headers.get("set-cookie"), null);
  } finally {
    await stopApp(app.child);
  }
});

test("Mongo-backed signup, login, logout, duplicate prevention, restart persistence, and unavailable storage", { skip: skipReason }, async () => {
  const testClient = new MongoClient(testUri, { serverSelectionTimeoutMS: 8000 });
  const port = await availablePort();
  const sessionSecret = randomBytes(32).toString("base64url");
  const database = testClient.db(testDbName);
  const profiles = database.collection("profiles");
  let app;
  let createdUserId = "";
  let secondCreatedUserId = "";

  try {
    await testClient.connect();
    await database.dropDatabase();
    await profiles.createIndex(
      { email: 1 },
      { unique: true, collation: { locale: "en", strength: 2 }, name: "uniq_profiles_email_ci" }
    );
    await profiles.createIndex(
      { phone: 1 },
      {
        unique: true,
        partialFilterExpression: { phone: { $type: "string", $gt: "" } },
        name: "uniq_profiles_phone_normalized",
      }
    );

    app = await startApp(port, testUri, testDbName, sessionSecret);
    const email = `arena-test-${randomUUID()}@example.test`;
    const password = `Arena-test-${randomBytes(12).toString("hex")}`;
    const phone = `+1415${String(randomBytes(4).readUInt32BE() % 10000000).padStart(7, "0")}`;
    const registerResponse = await fetch(`${app.baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email.toUpperCase(),
        password,
        displayName: "Arena Isolated Test",
        phone,
        username: "Arena_Tester",
        role: "admin",
        verified: true,
      }),
    });
    assert.equal(registerResponse.status, 201);
    const registered = await registerResponse.json();
    // First account on an empty database is bootstrapped as admin; client-supplied
    // role/verified fields are never trusted.
    assert.equal(registered.user.role, "admin");
    const cookie = sessionCookie(registerResponse);
    assert.ok(cookie.startsWith("arena_session="));

    const userId = registered.user.userId;
    createdUserId = userId;
    const stored = await profiles.findOne({ id: userId });
    assert.equal(stored?.role, "admin");
    assert.equal(stored?.verified, false);
    assert.equal(stored?.email, email.toLowerCase());
    assert.equal(stored?.username, "arena_tester");
    for (const identifier of [phone, "arena_tester", "@ARENA_TESTER"]) {
      const signIn = await fetch(`${app.baseUrl}/api/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier, password }),
      });
      assert.equal(signIn.status, 200);
      assert.equal((await signIn.json()).user.userId, userId);
    }
    const duplicateName = await fetch(`${app.baseUrl}/api/auth/register`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: `duplicate-${randomUUID()}@example.test`, username: "ARENA_TESTER", password }),
    });
    assert.equal(duplicateName.status, 409);

    const currentUserResponse = await fetch(`${app.baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    assert.equal(currentUserResponse.status, 200);
    assert.equal((await currentUserResponse.json()).user.role, "admin");

    const duplicateEmail = await fetch(`${app.baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.toUpperCase(), password, displayName: "Duplicate Email" }),
    });
    assert.equal(duplicateEmail.status, 409);

    const secondEmail = `arena-test-${randomUUID()}@example.test`;
    const duplicatePhone = await fetch(`${app.baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: secondEmail,
        password,
        phone,
        displayName: "Second Test User",
        role: "admin",
        verified: true,
      }),
    });
    assert.equal(duplicatePhone.status, 409);

    const secondAccount = await fetch(`${app.baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: secondEmail,
        password,
        displayName: "Second Test User",
        role: "admin",
        verified: true,
      }),
    });
    assert.equal(secondAccount.status, 201);
    const secondRegistered = await secondAccount.json();
    secondCreatedUserId = secondRegistered.user.userId;
    assert.equal(secondRegistered.user.role, "organizer");
    const secondStored = await profiles.findOne({ id: secondCreatedUserId });
    assert.equal(secondStored?.role, "organizer");
    assert.equal(secondStored?.verified, false);

    const conversationId = randomUUID();
    await database.collection("conversations").insertOne({
      id: conversationId, participantIds: [userId, secondCreatedUserId],
    });
    const messages = database.collection("messages");
    await messages.insertMany(Array.from({ length: 201 }, (_, i) => ({
      conversationId, id: randomUUID(), senderId: secondCreatedUserId, readBy: [],
      text: `Message ${i}`, createdAt: new Date(1700000000000 + i).toISOString(),
    })));
    const history = await fetch(`${app.baseUrl}/api/messages/conversations/${conversationId}`, {
      headers: { Cookie: cookie },
    });
    assert.equal(history.status, 200);
    const thread = (await history.json()).data;
    assert.equal(thread.length, 200);
    assert.equal(thread[0].text, "Message 1");
    assert.equal(thread.at(-1).text, "Message 200");
    assert.equal(await messages.countDocuments({ conversationId, readBy: userId }), 200);
    assert.deepEqual((await messages.findOne({ conversationId, text: "Message 0" })).readBy, []);

    const upload = async (bytes, mime, type) => {
      const form = new FormData();
      form.set("post", JSON.stringify({ titleEn: "District finals", sport: "cricket", type, approved: true }));
      form.set("file", new Blob([bytes], { type: mime }), "finals");
      return fetch(`${app.baseUrl}/api/posts`, {
        method: "POST", headers: { Cookie: sessionCookie(secondAccount) }, body: form,
      });
    };
    const image = await readFile("public/icons/arena-logo-96.png");
    assert.equal((await upload(image, "video/mp4", "reel")).status, 400);
    assert.equal((await upload(image, "image/png", "reel")).status, 400);
    assert.equal((await upload(Buffer.alloc(4194305), "image/png", "photo")).status, 413);
    const response = await upload(image, "image/png", "photo");
    assert.equal(response.status, 201);
    const { data: post } = await response.json();
    assert.equal(post.approved, false);
    assert.equal(post.media, undefined);
    const media = `${app.baseUrl}${post.mediaUrl}`;
    const feed = async () => (await (await fetch(`${app.baseUrl}/api/posts?type=feed`)).json()).data;
    assert.equal((await feed()).length, 0);
    assert.equal((await fetch(media)).status, 404);
    const postAction = (path, body) => fetch(`${app.baseUrl}/api/${path}`, {
      method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const savedPosts = async () => (await (await fetch(`${app.baseUrl}/api/saved?include=posts`, {
      headers: { Cookie: cookie },
    })).json()).data;
    const commentsPath = `posts/${post.id}/comment`;
    assert.equal((await fetch(`${app.baseUrl}/api/${commentsPath}`)).status, 404);
    assert.equal((await postAction(commentsPath, { content: "Not public" })).status, 404);
    assert.equal((await postAction(`posts/${post.id}/react`, { action: "like" })).status, 404);
    assert.equal((await postAction("saved", { itemId: post.id })).status, 404);
    assert.equal(await database.collection("comments").countDocuments({ postId: post.id }), 0);
    assert.equal(await database.collection("likes").countDocuments({ postId: post.id }), 0);
    assert.equal(await database.collection("saved_items").countDocuments({ itemId: post.id }), 0);
    for (const auth of [sessionCookie(secondAccount), cookie]) {
      assert.equal((await fetch(media, { headers: { Cookie: auth } })).status, 200);
    }
    const moderate = (action) => fetch(`${app.baseUrl}/api/admin/posts/${post.id}`, {
      method: "PATCH", headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    assert.equal((await moderate("approve")).status, 200);
    const published = await feed();
    assert.equal(published[0].id, post.id);
    assert.equal(published[0].media, undefined);
    assert.equal((await postAction("saved", { itemId: post.id })).status, 200);
    const saved = await savedPosts();
    assert.equal(saved[0].id, post.id);
    assert.equal(saved[0].media, undefined);
    assert.equal((await (await fetch(`${app.baseUrl}/api/posts?type=reels`)).json()).data.length, 0);
    const partial = await fetch(media, { headers: { Range: "bytes=2-9" } });
    assert.equal(partial.status, 206);
    assert.equal(partial.headers.get("content-range"), `bytes 2-9/${image.length}`);
    assert.deepEqual(Buffer.from(await partial.arrayBuffer()), image.subarray(2, 10));
    assert.equal((await fetch(media, { headers: { Range: "bytes=999999-" } })).status, 416);
    assert.equal((await moderate("reject")).status, 200);
    assert.equal((await fetch(media)).status, 404);
    assert.deepEqual(await savedPosts(), []);

    await stopApp(app.child);
    app = await startApp(port, testUri, testDbName, sessionSecret);
    const loginResponse = await fetch(`${app.baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    assert.equal(loginResponse.status, 200);
    const loginCookie = sessionCookie(loginResponse);
    assert.ok(loginCookie.startsWith("arena_session="));

    const meAfterRestart = await fetch(`${app.baseUrl}/api/auth/me`, {
      headers: { Cookie: loginCookie },
    });
    assert.equal(meAfterRestart.status, 200);
    assert.equal((await meAfterRestart.json()).user.userId, userId);

    const logoutResponse = await fetch(`${app.baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: loginCookie },
    });
    assert.equal(logoutResponse.status, 200);
    assert.match(logoutResponse.headers.get("set-cookie") ?? "", /Max-Age=0/i);
    const afterLogout = await fetch(`${app.baseUrl}/api/auth/me`);
    assert.equal((await afterLogout.json()).user, null);

  } finally {
    if (app) await stopApp(app.child);
    if (createdUserId) await profiles.deleteOne({ id: createdUserId }).catch(() => undefined);
    if (secondCreatedUserId) await profiles.deleteOne({ id: secondCreatedUserId }).catch(() => undefined);
    await testClient.close().catch(() => undefined);
  }
});
