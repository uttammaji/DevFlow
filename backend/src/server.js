import app from "./app.js";

import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

import { pool } from "./database/pool.js";
import { redis } from "./config/redis.js";

let shuttingDown = false;

const server = app.listen(env.PORT, () => {
    logger.info({
        port: env.PORT,
        environment: env.NODE_ENV
    },
        `${env.APP_NAME} API server started`
    );
});

async function shutdown(signal) {
    if (shuttingDown) return;

    shuttingDown = true;

    logger.info({ signal }, "Graceful shutdown started");

    const forceExit = setTimeout(() => {
        logger.error("Graceful shutdown timed out");
        process.exit(1);
    }, 15000);

    forceExit.unref();

    try {
        // Stop accepting new HTTP connections.
        await new Promise((resolve, reject) => {
            server.close((error) => {
                if (error) reject(error);
                else resolve();
            });
        });

        // Close Redis connection.
        try {
            await redis.quit();
        } catch (error) {
            logger.error({ err: error }, "Redis shutdown failed");
            redis.disconnect();
        }

        // Close PostgreSQL pool.
        await pool.end();

        clearTimeout(forceExit);

        logger.info("All connections closed successfully");

        process.exitCode = 0;
    } catch (error) {
        logger.error({ err: error }, "Graceful shutdown failed");
        process.exitCode = 1;
    }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

server.on("error", (error) => {
    logger.fatal({ err: error }, "HTTP server error");
    process.exit(1);
});