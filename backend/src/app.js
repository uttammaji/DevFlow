import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

import { checkDatabaseConnection } from "./database/pool.js";
import { checkRedisConnection } from "./config/redis.js";

import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";
import authRouter from "./modules/auth/auth.routes.js";

const app = express();

// Security headers
app.use(helmet());

// CORS
app.use(cors({
    origin: env.FRONTEND_URL,
    credentials: true
}));

app.use(cookieParser());

// Request logging
app.use(
    pinoHttp({
        logger
    })
);

// Request body limits
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use("/api/v1/auth", authRouter);

// API version
app.get("/api/v1", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to DevFlow API",
        version: "1.0.0"
    });
});

// Liveness check: verifies that the API process is running.
app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        status: "healthy",
        service: env.APP_NAME,
        timestamp: new Date().toISOString()
    });
});

// Readiness check: verifies required dependencies.

app.get("/ready", async (req, res) => {
    const checks = await Promise.allSettled([
        checkDatabaseConnection(),
        checkRedisConnection()
    ]);

    const databaseReady = checks[0].status === "fulfilled";
    const redisReady = checks[1].status === "fulfilled";

    if (!databaseReady) {
        logger.error({ err: checks[0].reason },
            "Neon database readiness check failed"
        );
    }

    if (!redisReady) {
        logger.error({ err: checks[1].reason },
            "Redis readiness check failed"
        );
    }

    const ready = databaseReady && redisReady;

    res.status(ready ? 200 : 503).json({
        success: ready,
        status: ready ? "ready" : "not_ready",
        dependencies: {
            database: databaseReady ? "connected" : "disconnected",
            redis: redisReady ? "connected" : "disconnected"
        },
        timestamp: new Date().toISOString()
    });
});


// 404 handling
app.use(notFound);

// Central error handling
app.use(errorHandler);

export default app;