import { Redis } from '@upstash/redis';

let cachedUpstashRedis: Redis | null = null;

export function getUpstashRedis(): Redis | null {
  if (cachedUpstashRedis) return cachedUpstashRedis;
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  cachedUpstashRedis = Redis.fromEnv();
  return cachedUpstashRedis;
}
