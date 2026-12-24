import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { pool } from "./pool.js";
import { ensureMigrationTable } from "./migrationUtils.js";
import { logger } from "../config/logger.js";

const currentDirectory = path.dirname(fileURLToPath(
    import.meta.url));
const migrationsDirectory = path.join(currentDirectory, "migrations");

async function migrate() {
    const client = await pool.connect();

    try {
        await client.query("SELECT pg_advisory_lock(739201)");

        await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

        const files = (await readdir(migrationsDirectory))
            .filter((file) => file.endsWith(".sql"))
            .sort();

        for (const file of files) {
            const existing = await client.query(
                "SELECT 1 FROM schema_migrations WHERE filename = $1", [file]
            );

            if (existing.rowCount > 0) {
                logger.info({ file }, "Migration already applied");
                continue;
            }

            const sql = await readFile(
                path.join(migrationsDirectory, file),
                "utf8"
            );

            await client.query("BEGIN");

            try {
                await client.query(sql);

                await client.query(
                    "INSERT INTO schema_migrations (filename) VALUES ($1)", [file]
                );

                await client.query("COMMIT");

                logger.info({ file }, "Migration applied");
            } catch (error) {
                await client.query("ROLLBACK");
                throw error;
            }
        }
    } finally {
        try {
            await client.query("SELECT pg_advisory_unlock(739201)");
        } finally {
            client.release();
        }

        await pool.end();
    }
}

migrate().catch((error) => {
    logger.error({ err: error }, "Database migration failed");
    process.exitCode = 1;
});