import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

test("database health only pings MongoDB and reports readiness", () => {
  const mongo = read("lib/mongodb.ts");
  const health = read("app/api/health/route.ts");
  assert.doesNotMatch(mongo, /createIndex\s*\(/);
  assert.match(mongo, /db\.command\(\{ ping: 1 \}\)/);
  assert.match(health, /databaseProvider: dbStatus\.provider/);
  assert.match(health, /status: ready \? 200 : 503/);
});

test("production APIs have no in-memory persistence fallback", () => {
  assert.equal(fs.existsSync(path.join(ROOT, "lib", "server-arena-store.ts")), false);
  for (const file of [
    "app/api/auth/register/route.ts",
    "app/api/auth/login/route.ts",
    "app/api/posts/route.ts",
    "app/api/saved/route.ts",
    "app/api/reports/route.ts",
    "app/api/contact/route.ts",
    "app/api/account/delete-request/route.ts",
  ]) {
    assert.doesNotMatch(read(file), /getArenaStore|server-arena-store/);
  }
});

test("sessions require a configured secret and re-read roles from MongoDB", () => {
  const session = read("lib/auth-session.ts");
  assert.match(session, /MIN_SESSION_SECRET_BYTES = 32/);
  assert.doesNotMatch(session, /ephemeral-session-secret|dev-session-secret/i);
  assert.match(session, /collection\(MONGO_COLLECTIONS\.profiles\)/);
  assert.match(session, /isUserRole\(profile\.role\)/);
});

test("registration ignores client role and verified fields", () => {
  const register = read("app/api/auth/register/route.ts");
  assert.match(register, /const isFirstAccount = .*countDocuments/);
  assert.match(register, /let role: "admin" \| "organizer" = isFirstAccount \? "admin" : "organizer"/);
  assert.match(register, /createIndex\(\{ bootstrapAdmin: 1 \}, \{ unique: true, sparse: true \}\)/);
  assert.match(register, /verified: false/);
  assert.doesNotMatch(register, /body\??\.role|body\??\.verified/);
});

test("profile index preparation is dry-run by default and never deletes profiles", () => {
  const script = read("scripts/prepare-profile-indexes.mjs");
  assert.match(script, /uniq_profiles_email_ci/);
  assert.match(script, /uniq_profiles_phone_normalized/);
  assert.match(script, /--confirm-production/);
  assert.match(script, /if \(apply && !productionConfirmed\)/);
  assert.doesNotMatch(script, /deleteMany|deleteOne|dropDatabase/);
  assert.match(script, /if \(!apply\)/);
});
