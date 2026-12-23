import { MongoClient } from "mongodb";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { loadEnvConfig: loadNextEnvConfig } = require("@next/env");
loadNextEnvConfig(process.cwd());

const apply = process.argv.includes("--apply");
const productionConfirmed = process.argv.includes("--confirm-production");
const uri = process.env.MONGODB_URI?.trim();
const dbName = process.env.MONGODB_DB?.trim();

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function normalizePhone(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const input = value.trim();
  const digits = input.replace(/\D/g, "");
  if (input.startsWith("+") && digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

function duplicateGroupCount(values) {
  const counts = new Map();
  for (const value of values) {
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.values()].filter((count) => count > 1).length;
}

if (!uri || !dbName) {
  console.error("MONGODB_URI and MONGODB_DB must be configured. Values are not printed.");
  process.exit(1);
}
if (apply && !productionConfirmed) {
  console.error("Index updates require --confirm-production because local configuration may target production. No changes were made.");
  process.exit(1);
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
try {
  await client.connect();
  const profiles = client.db(dbName).collection("profiles");
  const records = await profiles.find({}, { projection: { email: 1, phone: 1 } }).toArray();
  const normalized = records.map((record) => ({
    id: record._id,
    email: normalizeEmail(record.email),
    phone: normalizePhone(record.phone),
  }));
  const invalidEmails = normalized.filter((record) => !record.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email)).length;
  const invalidPhones = normalized.filter((record) => record.phone === null).length;
  const emailDuplicates = duplicateGroupCount(normalized.map((record) => record.email));
  const phoneDuplicates = duplicateGroupCount(normalized.map((record) => record.phone));

  console.log(`Profiles checked: ${records.length}`);
  console.log(`Duplicate normalized email groups: ${emailDuplicates}`);
  console.log(`Duplicate normalized phone groups: ${phoneDuplicates}`);
  console.log(`Invalid email records: ${invalidEmails}`);
  console.log(`Invalid non-empty phone records: ${invalidPhones}`);
  console.log("No email addresses, phone numbers, URIs, or database names are printed.");

  if (emailDuplicates || phoneDuplicates || invalidEmails || invalidPhones) {
    console.error("Preflight stopped. Resolve identifier conflicts manually; this script never deletes profiles.");
    process.exitCode = 2;
  } else if (!apply) {
    console.log("Dry run only. Re-run with --apply to normalize identifiers and create the indexes.");
  } else {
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

    const operations = normalized.map((record) => ({
      updateOne: {
        filter: { _id: record.id },
        update: { $set: { email: record.email, phone: record.phone ?? "" } },
      },
    }));
    if (operations.length) await profiles.bulkWrite(operations, { ordered: true });
    console.log("Identifier normalization and unique indexes completed.");
  }
} catch {
  console.error("Profile index preparation failed. Connection details and user data are withheld.");
  process.exitCode = 1;
} finally {
  await client.close().catch(() => undefined);
}
