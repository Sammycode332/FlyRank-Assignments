import { test } from "node:test";
import assert from "node:assert/strict";

import { enforceEnrichmentRules } from "../src/services/enrichment-rules.js";

const validOutput = {
    category: "technology" as const,
    summary: "A book about Python.",
    quality_flags: [] as (
        | "missing_description"
        | "insufficient_information"
        | "ambiguous_category"
        | "contradictory_information"
    )[],
    confidence: 0.95,
    needs_review: false
};

test("adds missing_description when description is absent", () => {
    const result = enforceEnrichmentRules(
        { title: "Python Basics" },
        validOutput
    );

    assert.ok(result.quality_flags.includes("missing_description"));
    assert.equal(result.needs_review, true);
});

test("requires review when confidence is below 0.5", () => {
    const result = enforceEnrichmentRules(
        { title: "Python Basics", description: "Learn Python." },
        { ...validOutput, confidence: 0.3 }
    );

    assert.equal(result.needs_review, true);
});

test("requires review when quality flags exist", () => {
    const result = enforceEnrichmentRules(
        { title: "Python Basics", description: "Learn Python." },
        {
            ...validOutput,
            quality_flags: ["ambiguous_category"]
        }
    );

    assert.equal(result.needs_review, true);
});

test("does not require review when all rules pass", () => {
    const result = enforceEnrichmentRules(
        { title: "Python Basics", description: "Learn Python." },
        validOutput
    );

    assert.equal(result.needs_review, false);
});

test("does not duplicate missing_description", () => {
    const result = enforceEnrichmentRules(
        { title: "Python Basics" },
        {
            ...validOutput,
            quality_flags: ["missing_description"]
        }
    );

    assert.equal(
        result.quality_flags.filter(flag => flag === "missing_description").length,
        1
    );
});

test("does not mutate the original AI output", () => {
    const original = {
        ...validOutput,
        quality_flags: [] as typeof validOutput.quality_flags
    };

    enforceEnrichmentRules(
        { title: "Python Basics" },
        original
    );

    assert.deepEqual(original.quality_flags, []);
});