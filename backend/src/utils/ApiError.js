export class ApiError extends Error {
    constructor(ststusCode, message, details = null) {
        super(message);

        this.ststusCode = ststusCode;
        this.details = details;
        this.isOperational = true;

        Error.captureStackTrace(this, this.constructor);
    }
}