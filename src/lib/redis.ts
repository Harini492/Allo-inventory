import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

function createRedisClient() {
  if (!process.env.REDIS_URL) {
    console.warn("REDIS_URL not set — distributed locking disabled, falling back to DB-level locking only");
    return null;
  }
  const client = new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
  });
  client.on("error", (err) => {
    console.error("Redis error:", err);
  });
  return client;
}

export const redis = globalForRedis.redis ?? createRedisClient();

if (process.env.NODE_ENV !== "production" && redis) {
  globalForRedis.redis = redis;
}

/**
 * Acquire a distributed lock with a TTL (in seconds).
 * Returns true if lock was acquired, false otherwise.
 */
export async function acquireLock(key: string, ttlSeconds: number): Promise<boolean> {
  if (!redis) return true; // fallback: trust DB constraints
  const result = await redis.set(`lock:${key}`, "1", "EX", ttlSeconds, "NX");
  return result === "OK";
}

/**
 * Release a distributed lock.
 */
export async function releaseLock(key: string): Promise<void> {
  if (!redis) return;
  await redis.del(`lock:${key}`);
}
