import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "production", "test"])
        .default("development"),

    PORT: z.coerce.number().int().positive().default(5000),

    APP_NAME: z.string().default("DevFlow"),

    DATABASE_URL: z.string().url(),

    DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),

    REDIS_URL: z.string().url(),

    JWT_ACCESS_SECRET: z.string().min(32),

    JWT_REFRESH_SECRET: z.string().min(32).optional(),

    JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),

    JWT_REFRESH_EXPIRES_IN: z.string().default("30d"),

    FRONTEND_URL: z.string().url().default("http://localhost:5173"),

    LOG_LEVEL: z.enum([
        "fatal", "error", "warn", "info", "debug", "trace"
    ]).default("info")
}).superRefine((config, context) => {
    if (config.NODE_ENV === "production" && !config.JWT_REFRESH_SECRET) {
        context.addIssue({
            code: "custom",
            path: ["JWT_REFRESH_SECRET"],
            message: "JWT_REFRESH_SECRET is required in production"
        });
    }
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
    console.error("Invalid environment configuration:");
    console.error(result.error.flatten().fieldErrors);
    process.exit(1);
}

export const env = Object.freeze({
    ...result.data,
    // Keep distinct signing keys without breaking existing local configurations.
    JWT_REFRESH_SECRET: result.data.JWT_REFRESH_SECRET ||
        `${result.data.JWT_ACCESS_SECRET}:devflow-refresh-v1`
});