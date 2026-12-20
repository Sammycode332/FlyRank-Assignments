// @ts-ignore
import { test } from "node:test";
// @ts-ignore
import assert from "node:assert/strict";

import {
    validateWithRepair,
    EnrichmentRepairError
} from "../src/llm/response-parser.js";
const validOutput = JSON.stringify({
    category: "technology",
    summary: "An introduction to programming.",
    quality_flags: [],
    confidence: 0.95,
    needs_review: false
});

const invalidOutput = JSON.stringify({
    category: "technology",
    summary: "An introduction to programming.",
    quality_flags: [],
    confidence: "high",
    needs_review: false
});

test("returns valid output without attempting repair", async () => {
    let repairCalls = 0;

    const result = await validateWithRepair(
        validOutput,
        async () => {
            repairCalls++;
            return validOutput;
        }
    );

    assert.equal(result.confidence, 0.95);
    assert.equal(repairCalls, 0);
});

test("repairs invalid output exactly once", async () => {
    let repairCalls = 0;

    const result = await validateWithRepair(
        invalidOutput,
        async () => {
            repairCalls++;
            return validOutput;
        }
    );

    assert.equal(result.confidence, 0.95);
    assert.equal(repairCalls, 1);
});
test("throws EnrichmentRepairError when repair also fails", async () => {
    let repairCalls = 0;

    await assert.rejects(
        () => validateWithRepair(
            invalidOutput,
            async () => {
                repairCalls++;
                return invalidOutput;
            }
        ),
        (error: unknown) => {
            assert.ok(error instanceof EnrichmentRepairError);
            assert.equal(error.originalOutput, invalidOutput);
            assert.equal(error.failedOutput, invalidOutput);
            assert.ok(error.validationError.length > 0);
            return true;
        }
    );

    assert.equal(repairCalls, 1);
});