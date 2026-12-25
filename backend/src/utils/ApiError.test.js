import test from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "./ApiError.js";

test("ApiError exposes statusCode and optional details", () => {
    const error = new ApiError(403, "Forbidden", { permission: "owner" });

    assert.equal(error.statusCode, 403);
    assert.equal(error.message, "Forbidden");
    assert.deepEqual(error.details, { permission: "owner" });
    assert.equal(error.isOperational, true);
});