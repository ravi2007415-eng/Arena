import { createRequire } from "node:module";
import path from "node:path";

export interface MongoConfig {
  uri: string;
  dbName: string;
}

export const DATABASE_PROVIDER = "mongodb" as const;

export const MONGO_COLLECTIONS = {
  profiles: "profiles",
  tournaments: "tournaments",
  fixtures: "fixtures",
  posts: "posts",
  reports: "reports",
  savedItems: "saved_items",
  blocks: "blocks",
  deletionRequests: "deletion_requests",
  moderationAudit: "moderation_audit",
  contactMessages: "contact_messages",
} as const;

type MongoDoc = Record<string, unknown>;

export interface MongoCollectionLike<T extends MongoDoc = MongoDoc> {
  find: (
    query?: MongoDoc,
    options?: { sort?: MongoDoc; limit?: number }
  ) => { toArray: () => Promise<T[]> };
  findOne: (query: MongoDoc) => Promise<T | null>;
  insertOne: (doc: T) => Promise<{ insertedId?: unknown }>;
  updateOne: (
    filter: MongoDoc,
    update: MongoDoc,
    options?: { upsert?: boolean }
  ) => Promise<{ modifiedCount?: number }>;
  deleteOne: (filter: MongoDoc) => Promise<{ deletedCount?: number }>;
  countDocuments: (filter?: MongoDoc) => Promise<number>;
  createIndex: (keys: MongoDoc, options?: MongoDoc) => Promise<string>;
}

export interface MongoDbLike {
  command: (cmd: MongoDoc) => Promise<MongoDoc>;
  collection: <T extends MongoDoc = MongoDoc>(
    name: string
  ) => MongoCollectionLike<T>;
}

interface MongoClientLike {
  connect: () => Promise<MongoClientLike>;
  db: (name?: string) => MongoDbLike;
}

interface MongoDriverModule {
  MongoClient: new (
    uri: string,
    options?: Record<string, unknown>
  ) => MongoClientLike;
}

declare global {
  var __arenaMongoClientPromise: Promise<MongoClientLike> | undefined;
  var __arenaMongoIndexesReady: boolean | undefined;
}

export function getMongoConfig(): MongoConfig | null {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;
  const dbName = process.env.MONGODB_DB?.trim() || "arena";
  return { uri, dbName };
}

export function isMongoConfigured(): boolean {
  return getMongoConfig() !== null;
}

function loadMongoDriver(): MongoDriverModule | null {
  try {
    const req = createRequire(path.join(process.cwd(), "package.json"));
    const mod = req("mongodb") as MongoDriverModule;
    if (mod && typeof mod.MongoClient === "function") {
      return mod;
    }
    return null;
  } catch {
    return null;
  }
}

export function isMongoDriverInstalled(): boolean {
  return loadMongoDriver() !== null;
}

async function ensureIndexes(db: MongoDbLike): Promise<void> {
  if (globalThis.__arenaMongoIndexesReady) return;
  try {
    await Promise.all([
      db.collection(MONGO_COLLECTIONS.profiles).createIndex({ email: 1 }, { unique: true }),
      db.collection(MONGO_COLLECTIONS.tournaments).createIndex({ slug: 1 }, { unique: true }),
      db.collection(MONGO_COLLECTIONS.tournaments).createIndex({ status: 1, start_date: 1 }),
      db.collection(MONGO_COLLECTIONS.reports).createIndex({ status: 1, created_at: -1 }),
      db.collection(MONGO_COLLECTIONS.savedItems).createIndex({ userId: 1, itemId: 1 }, { unique: true }),
      db.collection(MONGO_COLLECTIONS.blocks).createIndex({ userId: 1 }),
      db.collection(MONGO_COLLECTIONS.moderationAudit).createIndex({ createdAt: -1 }),
    ]);
    globalThis.__arenaMongoIndexesReady = true;
  } catch {
    // Non-fatal during initial boot
  }
}

export async function getMongoDb(): Promise<MongoDbLike | null> {
  const config = getMongoConfig();
  if (!config) return null;

  const driver = loadMongoDriver();
  if (!driver) return null;

  try {
    if (!globalThis.__arenaMongoClientPromise) {
      const client = new driver.MongoClient(config.uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
      });
      globalThis.__arenaMongoClientPromise = client.connect();
    }
    const client = await globalThis.__arenaMongoClientPromise;
    const db = client.db(config.dbName);
    await ensureIndexes(db);
    return db;
  } catch {
    globalThis.__arenaMongoClientPromise = undefined;
    return null;
  }
}

export async function getDatabaseStatus() {
  const configured = isMongoConfigured();
  const driverInstalled = isMongoDriverInstalled();
  let connected = false;

  if (configured && driverInstalled) {
    const db = await getMongoDb();
    if (db) {
      try {
        await db.command({ ping: 1 });
        connected = true;
      } catch {
        connected = false;
      }
    }
  }

  let message =
    "Waiting for MONGODB_URI in .env.local. Running in Demo Mode.";
  if (connected) {
    message = "Connected to MongoDB Atlas and database is ready.";
  } else if (configured && !driverInstalled) {
    message =
      "MONGODB_URI configured. Install 'mongodb' package (npm install mongodb) or deploy to Vercel to activate live Atlas persistence.";
  } else if (configured) {
    message = "MONGODB_URI configured, but Atlas cluster ping failed. Check IP access list or credentials.";
  }

  return {
    provider: DATABASE_PROVIDER,
    configured,
    driverInstalled,
    ready: connected,
    demoMode: !connected,
    message,
  };
}
