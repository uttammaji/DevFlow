import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import { env } from "../../config/env.js";
import { pool } from "../../database/pool.js";
import { ApiError } from "../../utils/ApiError.js";

const JWT_ISSUER = "devflow";
const JWT_AUDIENCE = "devflow-api";
const BCRYPT_ROUNDS = 12;
const DUMMY_PASSWORD_HASH = bcrypt.hash(
    randomBytes(32).toString("hex"), BCRYPT_ROUNDS
);

function hashToken(token) {
    return createHash("sha256").update(token).digest("hex");
}

function hashesMatch(left, right) {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);
    return leftBuffer.length === rightBuffer.length &&
        timingSafeEqual(leftBuffer, rightBuffer);
}

function createTokenPair(userId, sessionId) {
    const accessToken = jwt.sign({ sub: userId, sid: sessionId, tokenUse: "access" },
        env.JWT_ACCESS_SECRET, {
        algorithm: "HS256",
        expiresIn: env.JWT_ACCESS_EXPIRES_IN,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE
    }
    );
    const refreshToken = jwt.sign({
        sub: userId,
        sid: sessionId,
        tokenUse: "refresh",
        jti: randomUUID()
    },
        env.JWT_REFRESH_SECRET, {
        algorithm: "HS256",
        expiresIn: env.JWT_REFRESH_EXPIRES_IN,
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE
    }
    );
    const { exp } = jwt.decode(refreshToken);

    return {
        accessToken,
        refreshToken,
        refreshExpiresAt: new Date(exp * 1000)
    };
}

function publicUser(row) {
    return {
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        isVerified: row.is_verified,
        createdAt: row.created_at
    };
}

async function transaction(callback) {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const result = await callback(client);
        await client.query("COMMIT");
        return result;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

async function createSession(client, userId, req) {
    const sessionId = randomUUID();
    const tokens = createTokenPair(userId, sessionId);
    await client.query(
        `INSERT INTO auth_sessions
            (id, user_id, refresh_token_hash, expires_at, user_agent, ip_address)
         VALUES ($1, $2, $3, $4, $5, $6)`, [
        sessionId,
        userId,
        hashToken(tokens.refreshToken),
        tokens.refreshExpiresAt,
        req.get("user-agent") ? req.get("user-agent").slice(0, 500) : null,
        req.ip || null
    ]
    );
    return tokens;
}

export async function register(input, req) {
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    try {
        return await transaction(async (client) => {
            const inserted = await client.query(
                `INSERT INTO users (full_name, email, password_hash)
                 VALUES ($1, $2, $3)
                 RETURNING id, full_name, email, is_verified, created_at`, [input.fullName, input.email, passwordHash]
            );
            const user = inserted.rows[0];
            const tokens = await createSession(client, user.id, req);
            return { user: publicUser(user), ...tokens };
        });
    } catch (error) {
        if (error.code === "23505") {
            throw new ApiError(409, "An account with this email already exists");
        }
        throw error;
    }
}

export async function login(input, req) {
    const result = await pool.query(
        `SELECT id, full_name, email, password_hash, is_verified, created_at
         FROM users WHERE email = $1`, [input.email]
    );
    const user = result.rows[0];
    const passwordMatches = await bcrypt.compare(
        input.password,
        user ? user.password_hash : await DUMMY_PASSWORD_HASH
    );
    if (!user || !passwordMatches) {
        throw new ApiError(401, "Email or password is incorrect");
    }

    const tokens = await transaction((client) => createSession(client, user.id, req));
    return { user: publicUser(user), ...tokens };
}

function verifyRefreshToken(token) {
    try {
        const payload = jwt.verify(token, env.JWT_REFRESH_SECRET, {
            algorithms: ["HS256"],
            issuer: JWT_ISSUER,
            audience: JWT_AUDIENCE
        });
        if (payload.tokenUse !== "refresh" || !payload.sid || !payload.sub) {
            throw new Error("Invalid token claims");
        }
        return payload;
    } catch {
        throw new ApiError(401, "Refresh session is invalid or expired");
    }
}

export async function rotateRefreshToken(token) {
    if (!token) throw new ApiError(401, "Refresh session is required");
    const payload = verifyRefreshToken(token);

    const result = await transaction(async (client) => {
        const result = await client.query(
            `SELECT id, user_id, refresh_token_hash, expires_at, revoked_at
             FROM auth_sessions WHERE id = $1 AND user_id = $2 FOR UPDATE`, [payload.sid, payload.sub]
        );
        const session = result.rows[0];
        if (!session) throw new ApiError(401, "Refresh session is invalid or expired");

        const presentedHash = hashToken(token);
        if (!hashesMatch(session.refresh_token_hash.trim(), presentedHash)) {
            await client.query(
                `UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, NOW())
                 WHERE id = $1`, [session.id]
            );
            return { reuseDetected: true };
        }
        if (session.revoked_at || new Date(session.expires_at) <= new Date()) {
            throw new ApiError(401, "Refresh session is invalid or expired");
        }

        const tokens = createTokenPair(session.user_id, session.id);
        await client.query(
            `UPDATE auth_sessions
             SET refresh_token_hash = $2, expires_at = $3, last_used_at = NOW()
             WHERE id = $1`, [session.id, hashToken(tokens.refreshToken), tokens.refreshExpiresAt]
        );

        const userResult = await client.query(
            `SELECT id, full_name, email, is_verified, created_at
             FROM users WHERE id = $1`, [session.user_id]
        );
        return { user: publicUser(userResult.rows[0]), ...tokens };
    });

    if (result.reuseDetected) {
        throw new ApiError(401, "Refresh token reuse detected; session revoked");
    }
    return result;
}

export async function revokeRefreshToken(token) {
    if (!token) return;
    let payload;
    try {
        payload = jwt.verify(token, env.JWT_REFRESH_SECRET, {
            algorithms: ["HS256"],
            issuer: JWT_ISSUER,
            audience: JWT_AUDIENCE,
            ignoreExpiration: true
        });
    } catch {
        return;
    }
    if (payload.tokenUse !== "refresh" || !payload.sid) return;
    await pool.query(
        `UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, NOW())
         WHERE id = $1`, [payload.sid]
    );
}

export async function revokeAllSessions(userId) {
    await pool.query(
        `UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, NOW())
         WHERE user_id = $1 AND revoked_at IS NULL`, [userId]
    );
}

export async function getCurrentUser(userId) {
    const result = await pool.query(
        `SELECT id, full_name, email, is_verified, created_at
         FROM users WHERE id = $1`, [userId]
    );
    if (!result.rows[0]) throw new ApiError(404, "User not found");
    return publicUser(result.rows[0]);
}

export async function validateAccessSession(sessionId, userId) {
    const result = await pool.query(
        `SELECT 1 FROM auth_sessions
         WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
           AND expires_at > NOW()`, [sessionId, userId]
    );
    return result.rowCount === 1;
}

export function verifyAccessToken(token) {
    try {
        const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
            algorithms: ["HS256"],
            issuer: JWT_ISSUER,
            audience: JWT_AUDIENCE
        });
        if (payload.tokenUse !== "access" || !payload.sid || !payload.sub) {
            throw new Error("Invalid token claims");
        }
        return payload;
    } catch {
        throw new ApiError(401, "Authentication is required");
    }
}