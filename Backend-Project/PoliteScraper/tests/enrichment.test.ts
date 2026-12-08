// @ts-ignore Node.js type definitions are not available in this project.
import { test } from "node:test";
// @ts-ignore Node.js type definitions are not available in this project.
import assert from "node:assert/strict";
import { enrichBook } from "../src/services/enrichment.js";
import { enrichmentOutputSchema } from "../src/schemas/enrichment.js";

declare const process: {
    env: Record<string, string | undefined>;
};

// Test 1: Without a description
test("enriches a book without a description", async () => {
    process.env.LLM_STUB = "1";

    const result = await enrichBook({
        title: "Python Basics"
    });

    assert.equal(result.category, "other");
    assert.equal(result.confidence, 0.3);
    assert.equal(result.needs_review, true);

    assert.ok(
        result.quality_flags.includes("missing_description")
    );

    assert.equal(
        enrichmentOutputSchema.safeParse(result).success,
        true
    );
});

// Test 2: With a description
test("enriches a book with a description", async () => {
    process.env.LLM_STUB = "1";

    const result = await enrichBook({
        title: "Python Basics",
        description: "An introduction to Python programming."
    });

    assert.equal(result.category, "other");

    assert.equal(
        result.summary,
        "An introduction to Python programming."
    );

    assert.deepEqual(result.quality_flags, [
        "insufficient_information"
    ]);

    assert.equal(result.confidence, 0.3);
    assert.equal(result.needs_review, true);

    assert.equal(
        enrichmentOutputSchema.safeParse(result).success,
        true
    );
});

// Test 3: Whitespace-only description
test("handles whitespace-only descriptions", async () => {
    process.env.LLM_STUB = "1";

    const result = await enrichBook({
        title: "Python Basics",
        description: "     "
    });

    assert.equal(result.category, "other");

    assert.equal(
        result.summary,
        'A book titled "Python Basics".'
    );

    assert.deepEqual(result.quality_flags, [
        "insufficient_information",
        "missing_description"
    ]);

    assert.equal(result.confidence, 0.3);
    assert.equal(result.needs_review, true);

    assert.equal(
        enrichmentOutputSchema.safeParse(result).success,
        true
    );
});
test("rejects requests when stub mode is disabled", async () => {
    process.env.LLM_STUB = "0";

    try {
        await assert.rejects(
            () => enrichBook({
                title: "Python Basics"
            }),
            {
                message: "Live LLM mode is not implemented yet"
            }
        );
    } finally {
        process.env.LLM_STUB = "1";
    }
});