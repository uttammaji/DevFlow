import { z } from "zod";

const emailSchema = z.string().trim().email().max(254).transform(
    (email) => email.toLowerCase()
);

export const registerSchema = z.object({
    fullName: z.string().trim().min(2).max(255),
    email: emailSchema,
    password: z.string().min(12).max(128)
});

export const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1).max(128)
});

export function validateBody(schema) {
    return (req, res, next) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            return next(new ApiValidationError(result.error.flatten()));
        }

        req.validatedBody = result.data;
        return next();
    };
}

class ApiValidationError extends Error {
    constructor(details) {
        super("Request validation failed");
        this.statusCode = 400;
        this.details = details;
    }
}