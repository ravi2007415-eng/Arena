import fs from "node:fs";
import { MongoClient } from "mongodb";

// Load .env.local without printing any values.
if (fs.existsSync(".env.local")) {
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

const uri = process.env.MONGODB_URI ?? "";
const dbName = process.env.MONGODB_DB ?? "";
if (!uri || !dbName) {
  console.error("MONGODB_URI and MONGODB_DB must be configured in .env.local");
  process.exit(1);
}

let host;
try {
  host = new URL(uri.replace(/^mongodb\+srv:\/\//, "mongodb://")).hostname.toLowerCase();
} catch {
  console.error("MONGODB_URI is invalid");
  process.exit(1);
}

if (!["127.0.0.1", "localhost", "::1"].includes(host)) {
  console.error("setup-local-db only runs against a local MongoDB server. Use db:prepare-profile-indexes for remote databases.");
  process.exit(1);
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
try {
  await client.connect();
  const profiles = client.db(dbName).collection("profiles");
  const indexes = await profiles.listIndexes().toArray().catch((error) => {
    // On a fresh database createIndex creates the profiles collection as well.
    if (error.codeName === "NamespaceNotFound") return [];
    throw error;
  });
  const existing = new Set(indexes.map((index) => index.name));
  if (!existing.has("uniq_profiles_email_ci")) {
    await profiles.createIndex(
      { email: 1 },
      { unique: true, collation: { locale: "en", strength: 2 }, name: "uniq_profiles_email_ci" }
    );
  }
  if (!existing.has("uniq_profiles_phone_normalized")) {
    await profiles.createIndex(
      { phone: 1 },
      {
        unique: true,
        partialFilterExpression: { phone: { $type: "string", $gt: "" } },
        name: "uniq_profiles_phone_normalized",
      }
    );
  }
  await client.db(dbName).collection("posts").createIndex({ mentionsDue: 1, publishAt: 1 },
    { partialFilterExpression: { mentionsDue: true }, name: "scheduled_mentions" });
  console.log(`Local MongoDB indexes ready on database "${dbName}".`);
} finally {
  await client.close();
}
