import test from "node:test";
import assert from "node:assert/strict";

import { loginSchema, registerSchema } from "./auth.validation.js";

test("registration validates fields and normalizes email", () => {
    const result = registerSchema.safeParse({
        fullName: "  Dev Flow  ",
        email: "  DEV@EXAMPLE.COM  ",
        password: "a-secure-password"
    });

    assert.equal(result.success, true);
    assert.deepEqual(result.data, {
        fullName: "Dev Flow",
        email: "dev@example.com",
        password: "a-secure-password"
    });
});

test("registration rejects a short password and invalid email", () => {
    const result = registerSchema.safeParse({
        fullName: "Dev",
        email: "not-an-email",
        password: "short"
    });

    assert.equal(result.success, false);
    assert.deepEqual(
        result.error.issues.map(({ path }) => path[0]).sort(), ["email", "password"]
    );
});

test("login normalizes email and requires a password", () => {
    const result = loginSchema.safeParse({
        email: "USER@EXAMPLE.COM",
        password: "existing-password"
    });

    assert.equal(result.success, true);
    assert.equal(result.data.email, "user@example.com");
    assert.equal(loginSchema.safeParse({ email: "user@example.com" }).success, false);
});