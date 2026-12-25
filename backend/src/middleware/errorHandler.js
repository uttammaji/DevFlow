import { logger } from "../config/logger.js";

export function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.statusCode || (
        err instanceof SyntaxError && err.status === 400 ? 400 : 500
    );

    const message =
        statusCode >= 500 ?
            "Internal server error" :
            err.message;

    logger.error({
        err,
        method: req.method,
        path: req.originalUrl,
        statusCode
    },
        "Request failed"
    );

    res.status(statusCode).json({
        success: false,
        message,
        ...(err.details && statusCode < 500 ?
            { details: err.details } :
            {}),
        ...(process.env.NODE_ENV === "development" && statusCode >= 500 ?
            { debugMessage: err.message } :
            {})
    });
}