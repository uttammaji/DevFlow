import { ApiError } from "../../utils/ApiError.js";
import { validateAccessSession, verifyAccessToken } from "./auth.service.js";

export async function authenticate(req, res, next) {
    try {
        const authorization = req.get("authorization") || "";
        const [scheme, token, extra] = authorization.split(" ");
        if (scheme !== "Bearer" || !token || extra) {
            throw new ApiError(401, "Authentication is required");
        }

        const payload = verifyAccessToken(token);
        if (!await validateAccessSession(payload.sid, payload.sub)) {
            throw new ApiError(401, "Authentication session is no longer active");
        }

        req.auth = { userId: payload.sub, sessionId: payload.sid };
        return next();
    } catch (error) {
        return next(error);
    }
}