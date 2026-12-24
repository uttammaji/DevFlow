import pino from "pino";
import { env } from "./env.js";

export const logger = pino({
    level: env.LOG_LEVEL,
    timestamp: pino.stdTimeFunctions.isoTime,

    redact: {
        paths: [
            'password',
            'token',
            'authorization',
            'cookie',
            'DATABASE_URI',
        ],

        censor: "[REDACTED]"
    }
});