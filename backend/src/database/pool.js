import pg from 'pg';

import { env } from "../config/env.js";

import { logger } from "../config/logger.js";

const { Pool } = pg;

export const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DB_POOL_MAX,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 20000,

    ssl: {
        rejectUnauthorized: true
    },

    application_name: env.APP_NAME
});

pool.on("connect", () => {
    logger.info("Database connection established");
})

pool.on("error", (err) => {
    logger.error("Database connection error:", err);
})


export async function checkDatabaseConnection() {
    const result = await pool.query(`
        SELECT NOW() AS current_time,
        current_database() AS database_name,
        
        `)

    return result.rows[0];
}