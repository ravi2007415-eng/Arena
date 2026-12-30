import { MongoClient, type Db } from "mongodb";

export interface MongoConfig {
  uri: string;
  dbName: string;
}

export const DATABASE_PROVIDER = "mongodb" as const;

export const MONGO_COLLECTIONS = {
  profiles: "profiles",
  posts: "posts",
  reports: "reports",
  savedItems: "saved_items",
  deletionRequests: "deletion_requests",
  contactMessages: "contact_messages",
  likes: "likes",
  comments: "comments",
  follows: "follows",
  notifications: "notifications",
  stories: "stories",
  conversations: "conversations",
  messages: "messages",
} as const;

declare global {
  // Reuse one pool per warm Node.js serverless instance.
  var __arenaMongoClientPromise: Promise<MongoClient> | undefined;
  var __arenaMongoUri: string | undefined;
}

export function getMongoConfig(): MongoConfig | null {
  const uri = process.env.MONGODB_URI?.trim();
  const dbName = process.env.MONGODB_DB?.trim();
  if (!uri || !dbName) return null;
  return { uri, dbName };
}

export function isMongoConfigured(): boolean {
  return getMongoConfig() !== null;
}

function getClientPromise(uri: string): Promise<MongoClient> {
  if (!globalThis.__arenaMongoClientPromise || globalThis.__arenaMongoUri !== uri) {
    const previous = globalThis.__arenaMongoClientPromise;
    if (previous) {
      void previous.then((client) => client.close()).catch(() => undefined);
    }

    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      maxIdleTimeMS: 60_000,
      connectTimeoutMS: 8_000,
      serverSelectionTimeoutMS: 8_000,
      retryWrites: true,
    });
    const pending = client.connect().catch(async (error: unknown) => {
      if (globalThis.__arenaMongoClientPromise === pending) {
        globalThis.__arenaMongoClientPromise = undefined;
        globalThis.__arenaMongoUri = undefined;
      }
      await client.close().catch(() => undefined);
      throw error;
    });

    globalThis.__arenaMongoUri = uri;
    globalThis.__arenaMongoClientPromise = pending;
  }

  return globalThis.__arenaMongoClientPromise;
}

// Driver errors can contain connection details. Only log fixed categories.
let nextDiagnostic = 0;
function logDatabaseFailure(stage: "connect" | "ping" | "indexes", error: unknown) {
  if (Date.now() < nextDiagnostic) return;
  nextDiagnostic = Date.now() + 60_000;
  const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
  const message = error instanceof Error ? error.message : "";
  const category =
    code === 18 || /authentication failed|bad auth/i.test(message) ? "authentication" :
    code === 13 ? "authorization" :
    code === 26 ? "missing collection" :
    /querySrv|queryTxt|ENOTFOUND|EAI_AGAIN|ENODATA/i.test(message) ? "DNS" :
    /certificate|TLS|SSL/i.test(message) ? "TLS" :
    error instanceof Error && /MongoParseError|MongoInvalidArgumentError/.test(error.name) ? "configuration" :
    /timed out|ECONN|ETIMEDOUT|server selection/i.test(message) ? "network or server selection" :
    "unclassified";
  console.error(`[Arena] MongoDB ${stage} failed: ${category}`);
}

export async function getMongoDb(): Promise<Db | null> {
  const config = getMongoConfig();
  if (!config) return null;

  try {
    const client = await getClientPromise(config.uri);
    return client.db(config.dbName);
  } catch (error) {
    logDatabaseFailure("connect", error);
    return null;
  }
}

export async function areProfileIdentifierIndexesReady(db: Db): Promise<boolean> {
  try {
    const indexes = await db.collection(MONGO_COLLECTIONS.profiles).listIndexes().toArray();
    const emailIndex = indexes.find((index) => index.name === "uniq_profiles_email_ci");
    const phoneIndex = indexes.find((index) => index.name === "uniq_profiles_phone_normalized");
    return Boolean(
      emailIndex?.unique === true &&
      emailIndex.key?.email === 1 &&
      emailIndex.collation?.locale === "en" &&
      emailIndex.collation?.strength === 2 &&
      phoneIndex?.unique === true &&
      phoneIndex.key?.phone === 1 &&
      phoneIndex.partialFilterExpression?.phone?.$gt === ""
    );
  } catch (error) {
    logDatabaseFailure("indexes", error);
    return false;
  }
}

export function isMongoDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export async function getDatabaseStatus() {
  const configured = isMongoConfigured();
  let ready = false;
  let connected = false;
  let identifierIndexesReady = false;

  if (configured) {
    const db = await getMongoDb();
    if (db) {
      try {
        await db.command({ ping: 1 });
        connected = true;
        identifierIndexesReady = await areProfileIdentifierIndexesReady(db);
        ready = identifierIndexesReady;
      } catch (error) {
        logDatabaseFailure("ping", error);
        ready = false;
      }
    }
  }

  return {
    provider: DATABASE_PROVIDER,
    configured,
    driverInstalled: true,
    connected,
    identifierIndexesReady,
    ready,
    message: ready
      ? "MongoDB is ready."
      : connected
        ? "MongoDB is connected, but required account indexes are not ready."
        : "MongoDB is not ready. Check server configuration and network access.",
  };
}
