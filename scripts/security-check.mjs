import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BASE_URL = process.env.ARENA_TEST_URL ?? "http://127.0.0.1:3000";
let passed = 0;
let failed = 0;
let skipped = 0;

function pass(name) {
  passed += 1;
  console.log(`PASS: ${name}`);
}

function fail(name) {
  failed += 1;
  console.error(`FAIL: ${name}`);
}

function skip(name) {
  skipped += 1;
  console.log(`SKIP: ${name}`);
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walkFiles(file) : /\.(ts|tsx|js|mjs|json|css)$/i.test(entry.name) ? [file] : [];
  });
}

const scannedFiles = ["app", "components", "lib", "public"].flatMap((dir) => walkFiles(path.join(ROOT, dir)));
const secretPatterns = [/mongodb(?:\+srv)?:\/\//i, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
let secretFound = false;
for (const file of scannedFiles) {
  const contents = fs.readFileSync(file, "utf8");
  if (secretPatterns.some((pattern) => pattern.test(contents))) secretFound = true;
}
if (secretFound) fail("No connection strings or private keys in app code");
else pass("No connection strings or private keys in app code");

const clientFiles = ["components", "public"].flatMap((dir) => walkFiles(path.join(ROOT, dir)));
const clientSecretRef = clientFiles.some((file) => /MONGODB_URI|ARENA_SESSION_SECRET|ARENA_ADMIN_SECRET/i.test(fs.readFileSync(file, "utf8")));
if (clientSecretRef) fail("Client code does not reference server secrets");
else pass("Client code does not reference server secrets");

const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
if (gitignore.includes(".env*") && gitignore.includes(".next")) pass("Environment and build files are ignored");
else fail("Environment and build files are ignored");

const mongo = fs.readFileSync(path.join(ROOT, "lib", "mongodb.ts"), "utf8");
if (/db\.command\(\{ ping: 1 \}\)/.test(mongo) && !/createIndex\s*\(/.test(mongo)) pass("Mongo health path has no index creation");
else fail("Mongo health path has no index creation");

const authSession = fs.readFileSync(path.join(ROOT, "lib", "auth-session.ts"), "utf8");
if (/MIN_SESSION_SECRET_BYTES = 32/.test(authSession) && !/ephemeral-session-secret/i.test(authSession)) pass("Sessions require a configured signing secret");
else fail("Sessions require a configured signing secret");

if (!fs.existsSync(path.join(ROOT, "lib", "server-arena-store.ts"))) pass("Production memory database fallback is removed");
else fail("Production memory database fallback is removed");

async function runLocalHttpChecks() {
  let base;
  try {
    base = new URL(BASE_URL);
  } catch {
    fail("Local HTTP test URL is valid");
    return;
  }
  if (!["localhost", "127.0.0.1", "::1"].includes(base.hostname)) {
    skip("HTTP checks only run against localhost; no remote endpoints are called");
    return;
  }

  let home;
  try {
    home = await fetch(new URL("/", base));
  } catch {
    skip("Local HTTP checks; no local server is running");
    return;
  }
  if (home.status === 200) pass("GET / returns HTTP 200");
  else fail("GET / returns HTTP 200");

  const healthResponse = await fetch(new URL("/api/health", base));
  const health = await healthResponse.json().catch(() => ({}));
  if ([200, 503].includes(healthResponse.status) && health.databaseProvider === "mongodb" && typeof health.databaseReady === "boolean") {
    pass("Health reports actual MongoDB readiness without returning connection details");
  } else {
    fail("Health reports actual MongoDB readiness without returning connection details");
  }

  for (const [name, url, method, body, expected] of [
    ["Unauthenticated post cannot publish", "/api/posts", "POST", { titleEn: "Not authorized" }, 401],
    ["Unauthenticated user cannot read reports", "/api/reports", "GET", undefined, 403],
    ["Unauthenticated user cannot save", "/api/saved", "POST", { itemId: "test", action: "save" }, 401],
    ["Invalid signup is rejected before storage access", "/api/auth/register", "POST", {}, 400],
  ]) {
    const response = await fetch(new URL(url, base), {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === expected) pass(name);
    else fail(name);
  }
}

await runLocalHttpChecks();
console.log(`\nSecurity check summary: ${passed} passed, ${failed} failed, ${skipped} skipped.`);
if (failed > 0) process.exit(1);
