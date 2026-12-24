import { pool } from './pool.js';

export async function ensureMigrationTable() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS migrations (
            id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            filename VARCHAR(255) NOT NULL UNIQUE,
            executed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    `);
}