import Redis from "ioredis";

import { env } from "./env.js";

import { logger } from "./logger.js";

export const redis = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true
});

redis.on("connect", () => {
    logger.info("Redis connection established");
})

redis.on("error", (err) => {
    logger.error("Redis connection error:", err);
})

export async function checkRedisConnection() {
    const result = await redis.ping();

    if (result !== "PONG") {
        throw new Error("Redis connection failed");
    }

    return result;
}