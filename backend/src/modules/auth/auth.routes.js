import { Router } from "express";
import rateLimit from "express-rate-limit";

import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate } from "./auth.middleware.js";
import {
    currentUserHandler,
    loginHandler,
    logoutAllHandler,
    logoutHandler,
    refreshHandler,
    registerHandler
} from "./auth.controller.js";
import { loginSchema, registerSchema, validateBody } from "./auth.validation.js";

const router = Router();
const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many authentication attempts. Try again later."
    }
});

router.post("/register", authRateLimit, validateBody(registerSchema),
    asyncHandler(registerHandler));
router.post("/login", authRateLimit, validateBody(loginSchema),
    asyncHandler(loginHandler));
router.post("/refresh", authRateLimit, asyncHandler(refreshHandler));
router.post("/logout", asyncHandler(logoutHandler));
router.post("/logout-all", authenticate, asyncHandler(logoutAllHandler));
router.get("/me", authenticate, asyncHandler(currentUserHandler));

export default router;