import pino from "pino";
import { env } from "./env.js";

export const logger = pino({
    level: env.LOG_LEVEL,
    timestamp: pino.stdTimeFunctions.isoTime,

    redact: {
        paths: [
            'password',
            'token',
            'accessToken',
            'refreshToken',
            'password_hash',
            'refresh_token_hash',
            'authorization',
            'cookie',
            'req.headers.authorization',
            'req.headers.cookie',
            'res.headers.set-cookie',
            'req.body.password',
            'req.body.refreshToken',
            'DATABASE_URL',
        ],

        censor: "[REDACTED]"
    }
});