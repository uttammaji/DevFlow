import pg from "pg";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const { Pool } = pg;

export const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DB_POOL_MAX,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    application_name: "devflow-backend"
});

pool.on("connect", () => {
    logger.info("PostgreSQL connection established");
});

pool.on("error", (error) => {
    logger.error({ err: error }, "PostgreSQL pool error");
});

export async function checkDatabaseConnection() {
    const result = await pool.query(`
    SELECT
      NOW() AS current_time,
      current_database() AS database_name
  `);

    return result.rows[0];
}