import { env } from "../../config/env.js";
import {
    getCurrentUser,
    login,
    register,
    revokeAllSessions,
    revokeRefreshToken,
    rotateRefreshToken
} from "./auth.service.js";

const REFRESH_COOKIE = "devflow_refresh";
const cookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth"
};

function setRefreshCookie(res, token, expiresAt) {
    res.cookie(REFRESH_COOKIE, token, {
        ...cookieOptions,
        expires: expiresAt
    });
}

function clearRefreshCookie(res) {
    res.clearCookie(REFRESH_COOKIE, cookieOptions);
}

function sendSession(res, session, status = 200) {
    setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
    return res.status(status).json({
        success: true,
        data: {
            user: session.user,
            accessToken: session.accessToken
        }
    });
}

export async function registerHandler(req, res) {
    const session = await register(req.validatedBody, req);
    return sendSession(res, session, 201);
}

export async function loginHandler(req, res) {
    const session = await login(req.validatedBody, req);
    return sendSession(res, session);
}

export async function refreshHandler(req, res) {
    const session = await rotateRefreshToken(req.cookies[REFRESH_COOKIE]);
    return sendSession(res, session);
}

export async function logoutHandler(req, res) {
    await revokeRefreshToken(req.cookies[REFRESH_COOKIE]);
    clearRefreshCookie(res);
    return res.status(200).json({ success: true, data: { loggedOut: true } });
}

export async function logoutAllHandler(req, res) {
    await revokeAllSessions(req.auth.userId);
    clearRefreshCookie(res);
    return res.status(200).json({ success: true, data: { loggedOut: true } });
}

export async function currentUserHandler(req, res) {
    const user = await getCurrentUser(req.auth.userId);
    return res.status(200).json({ success: true, data: { user } });
}