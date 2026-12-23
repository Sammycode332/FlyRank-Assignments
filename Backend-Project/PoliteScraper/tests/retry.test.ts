// @ts-ignore
import { test } from "node:test";
// @ts-ignore
import assert from "node:assert/strict";

import { shouldRetry,withRetry} from "../src/llm/retry.js";
import Anthropic from "@anthropic-ai/sdk";
test("does not retry authentication errors", () => {
    const error = { status: 401 };

    assert.equal(shouldRetry(error), false);
});
test("does not retry bad request errors", () => {
    assert.equal(shouldRetry({ status: 400 }), false);
});

test("does not retry forbidden errors", () => {
    assert.equal(shouldRetry({ status: 403 }), false);
});

test("retries rate limit errors", () => {
    assert.equal(shouldRetry({ status: 429 }), true);
});

test("retries server errors", () => {
    assert.equal(shouldRetry({ status: 503 }), true);
});
test("retries a failed operation and returns the successful result", async () => {
    let calls = 0;

    const result = await withRetry(async () => {
        calls++;

        if (calls === 1) {
            throw {
                status: 503,
                headers: new Headers({
                    "retry-after": "0"
                })
            };
        }

        return "success";
    }, 3);

    assert.equal(result, "success");
    assert.equal(calls, 2);
});
test("does not retry a non-retryable error", async () => {
    let calls = 0;

    await assert.rejects(
        withRetry(async () => {
            calls++;
            throw { status: 401 };
        }, 3)
    );

    assert.equal(calls, 1);
});
test("stops after exhausting the maximum retries", async () => {
    let calls = 0;

    await assert.rejects(
        withRetry(async () => {
            calls++;

            throw {
                status: 503,
                headers: new Headers({
                    "retry-after": "0"
                })
            };
        }, 3)
    );

    assert.equal(calls, 4);
});
test("retries API connection timeout errors", () => {
    const error = {
        name: "APIConnectionTimeoutError"
    };

    assert.equal(shouldRetry(error), true);
});
test("retries gateway timeout errors", () => {
    assert.equal(shouldRetry({ status: 504 }), true);
});