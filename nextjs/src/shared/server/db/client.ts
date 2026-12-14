import "server-only";
import { MongoClient, type ClientSession, type Db } from "mongodb";
import { env } from "../env";

// One MongoClient per process (kept across hot reloads in development). The database must be a replica
// set (a single node is fine): intake and verdicts use multi-document transactions.

type Cache = { client?: MongoClient; connecting?: Promise<MongoClient> };
const globalCache = globalThis as typeof globalThis & { __polMongo?: Cache };
const cache: Cache = (globalCache.__polMongo ??= {});

export async function mongoClient(): Promise<MongoClient> {
  if (cache.client) return cache.client;
  cache.connecting ??= (async () => {
    const client = new MongoClient(env().MONGODB_URI, {
      appName: "problems-of-life",
      maxPoolSize: 20,
      serverSelectionTimeoutMS: 5_000,
      retryWrites: true,
      retryReads: true,
    });
    try {
      await client.connect();
    } catch (error) {
      cache.connecting = undefined;
      throw error;
    }
    cache.client = client;
    return client;
  })();
  return cache.connecting;
}

export async function db(): Promise<Db> {
  return (await mongoClient()).db(env().MONGODB_DB);
}

/** Runs `fn` in a transaction (majority writes, retried on transient errors by the driver). */
export async function inTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const client = await mongoClient();
  const session = client.startSession();
  try {
    return await session.withTransaction(fn, {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
      readPreference: "primary",
    });
  } finally {
    await session.endSession();
  }
}

/** For tests: close the shared client. */
export async function closeMongoForTests(): Promise<void> {
  const client = cache.client;
  cache.client = undefined;
  cache.connecting = undefined;
  await client?.close();
}
