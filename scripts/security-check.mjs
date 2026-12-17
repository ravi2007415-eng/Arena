import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BASE_URL = process.env.ARENA_TEST_URL ?? "http://127.0.0.1:3000";

let passed = 0;
let failed = 0;

function pass(name, detail = "") {
  passed += 1;
  console.log(`PASS: ${name}${detail ? ` (${detail})` : ""}`);
}

function fail(name, detail = "") {
  failed += 1;
  console.error(`FAIL: ${name}${detail ? ` (${detail})` : ""}`);
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (/\.(ts|tsx|js|mjs|json|css)$/i.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

// 1. Secret leak scan in frontend/app code
const scanDirs = ["app", "components", "lib", "public"];
const forbiddenPatterns = [
  /mongodb(\+srv)?:\/\//i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

let secretHits = [];
for (const dir of scanDirs) {
  for (const file of walkFiles(path.join(ROOT, dir))) {
    const text = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      if (pattern.test(text)) {
        secretHits.push(`${path.relative(ROOT, file)} matched ${pattern}`);
      }
    }
  }
}

// Also ensure client components never reference server secrets or MONGODB_URI
for (const dir of ["components", "public"]) {
  for (const file of walkFiles(path.join(ROOT, dir))) {
    const text = fs.readFileSync(file, "utf8");
    if (/MONGODB_URI|ARENA_ADMIN_SECRET|ARENA_API_SECRET/i.test(text)) {
      secretHits.push(`${path.relative(ROOT, file)} referenced server secret env var`);
    }
  }
}

if (secretHits.length === 0) {
  pass("No secret keys in app/components/lib/public");
} else {
  fail("Secret pattern found in code", secretHits.join("; "));
}

// 2. .gitignore checks
const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
for (const entry of [".env*", "*.jks", "*.keystore", ".next"]) {
  if (gitignore.includes(entry)) {
    pass(`.gitignore excludes ${entry}`);
  } else {
    fail(`.gitignore missing ${entry}`);
  }
}

// 3. Database migration & Supabase removal checks
const mongoConfigPath = path.join(ROOT, "lib", "mongodb.ts");
if (fs.existsSync(mongoConfigPath)) {
  pass("MongoDB readiness module present (lib/mongodb.ts)");
} else {
  fail("Missing lib/mongodb.ts");
}

if (!fs.existsSync(path.join(ROOT, "lib", "supabase.ts")) && !fs.existsSync(path.join(ROOT, "supabase"))) {
  pass("Supabase files removed cleanly");
} else {
  fail("Leftover Supabase files still present");
}

const pkgText = fs.readFileSync(path.join(ROOT, "package.json"), "utf8");
if (!pkgText.includes("@supabase/")) {
  pass("package.json free of Supabase packages");
} else {
  fail("package.json still lists @supabase packages");
}

// 4. Live HTTP security checks (only if server is reachable)
async function runHttpChecks() {
  let homeRes;
  try {
    homeRes = await fetch(`${BASE_URL}/`);
  } catch {
    fail("Live server unreachable", `${BASE_URL} is not running`);
    return;
  }

  if (homeRes.status === 200) {
    pass("GET / returns 200");
  } else {
    fail("GET / unexpected status", String(homeRes.status));
  }

  const healthRes = await fetch(`${BASE_URL}/api/health`);
  const healthJson = await healthRes.json().catch(() => ({}));
  if (healthRes.ok && healthJson.databaseProvider === "mongodb") {
    pass("Health endpoint reports databaseProvider: mongodb");
  } else {
    fail("Health endpoint did not report mongodb provider");
  }

  const headerChecks = [
    ["x-content-type-options", "nosniff"],
    ["x-frame-options", "DENY"],
    ["referrer-policy", "strict-origin-when-cross-origin"],
  ];

  for (const [headerName, expectedValue] of headerChecks) {
    const actual = homeRes.headers.get(headerName);
    if (actual === expectedValue) {
      pass(`Header ${headerName}`, actual);
    } else {
      fail(`Header ${headerName}`, `got ${actual ?? "missing"}`);
    }
  }

  const guardedEndpoints = [
    {
      name: "Unauthenticated POST /api/tournaments",
      url: `${BASE_URL}/api/tournaments`,
      method: "POST",
      body: "{}",
      expectedStatus: 401,
    },
    {
      name: "Invalid UUID PATCH /api/tournaments/bad-id",
      url: `${BASE_URL}/api/tournaments/bad-id`,
      method: "PATCH",
      body: "{}",
      expectedStatus: 400,
    },
    {
      name: "Invalid UUID DELETE /api/tournaments/bad-id",
      url: `${BASE_URL}/api/tournaments/bad-id`,
      method: "DELETE",
      expectedStatus: 400,
    },
    {
      name: "Unauthenticated GET /api/admin/dashboard",
      url: `${BASE_URL}/api/admin/dashboard`,
      method: "GET",
      expectedStatus: 401,
    },
    {
      name: "Unauthenticated PATCH /api/admin/tournaments/[uuid]",
      url: `${BASE_URL}/api/admin/tournaments/00000000-0000-0000-0000-000000000000`,
      method: "PATCH",
      body: "{}",
      expectedStatus: 401,
    },
    {
      name: "Invalid UUID PATCH /api/admin/tournaments/bad-id",
      url: `${BASE_URL}/api/admin/tournaments/bad-id`,
      method: "PATCH",
      body: "{}",
      expectedStatus: 400,
    },
    {
      name: "Unauthenticated PATCH /api/admin/reports/[uuid]",
      url: `${BASE_URL}/api/admin/reports/00000000-0000-0000-0000-000000000000`,
      method: "PATCH",
      body: "{}",
      expectedStatus: 401,
    },
    {
      name: "Unauthenticated PATCH /api/admin/deletion-requests/[uuid]",
      url: `${BASE_URL}/api/admin/deletion-requests/00000000-0000-0000-0000-000000000000`,
      method: "PATCH",
      body: "{}",
      expectedStatus: 401,
    },
  ];

  for (const check of guardedEndpoints) {
    const res = await fetch(check.url, {
      method: check.method,
      headers: check.body ? { "Content-Type": "application/json" } : undefined,
      body: check.body,
    });
    if (res.status === check.expectedStatus) {
      pass(check.name, `HTTP ${res.status}`);
    } else {
      fail(check.name, `expected ${check.expectedStatus}, got ${res.status}`);
    }
  }
}

await runHttpChecks();

console.log(`\nSecurity check summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
