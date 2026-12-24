
import { readFile } from "node:fs/promises";
import { enrichmentOutputSchema } from "../src/schemas/enrichment.js";
import { PROMPT_VERSION } from "../src/llm/prompt-loader.js";

interface EvalCase {
    id: string;
    input: {
        title: string;
        description?: string;
        price?: number;
        rating?: number;
    };
    checks: {
        category?: string;
        requiredFlags?: string[];
        needsReview?: boolean;
        maxConfidence?: number;
    };
}

const API_URL = "http://localhost:3000/enrich";

async function runEvaluations(): Promise<void> {
    const rawCases = await readFile("evals/cases.json", "utf-8");
    const allCases: EvalCase[] = JSON.parse(rawCases);
    const selectedId = process.argv[2];
    
    const cases = selectedId
        ? allCases.filter((testCase) => testCase.id === selectedId)
        : allCases;
    
    if (cases.length === 0) {
        throw new Error(`No evaluation case found with id: ${selectedId}`);
    }
    let schemaPassed = 0;
    let behaviourPassed = 0;

    console.log(`\nEvaluation prompt version: ${PROMPT_VERSION}`);
    console.log(`Total evaluation cases: ${cases.length}\n`);

    for (const testCase of cases) {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(testCase.input)
        });

        let output: unknown;

        try {
            output = await response.json();
        } catch {
            output = null;
        }

        const parsed = enrichmentOutputSchema.safeParse(output);

        const schemaValid = response.status === 200 && parsed.success;

        if (schemaValid) {
            schemaPassed++;
        }

        const failures: string[] = [];

        if (!schemaValid) {
            failures.push(`HTTP ${response.status}`);

            if(!parsed.success){
                failures.push("Response does not match the expected output schema")
            }
            failures.push(`Response body: ${JSON.stringify(output)}`);
        } else {
            const result = parsed.data;
            const checks = testCase.checks;

            if (
                checks.category !== undefined &&
                result.category !== checks.category
            ) {
                failures.push(
                    `Expected category ${checks.category}, got ${result.category}`
                );
            }

            for (const flag of checks.requiredFlags ?? []) {
                if (!result.quality_flags.includes(flag as typeof result.quality_flags[number])) {
                    failures.push(`Missing required flag: ${flag}`);
                }
            }

            if (
                checks.needsReview !== undefined &&
                result.needs_review !== checks.needsReview
            ) {
                failures.push(
                    `Expected needs_review=${checks.needsReview}, got ${result.needs_review}`
                );
            }

            if (
                checks.maxConfidence !== undefined &&
                result.confidence >= checks.maxConfidence
            ) {
                failures.push(
                    `Expected confidence below ${checks.maxConfidence}, got ${result.confidence}`
                );
            }
        }

        const passed = schemaValid && failures.length === 0;
        if (!passed && parsed.success) {
            console.log(
                `  - Actual response: ${JSON.stringify(parsed.data)}`
            );
        }
        if (passed) {
            behaviourPassed++;
        }

        console.log(
            `${passed ? "PASS" : "FAIL"} ${testCase.id}`
        );

        for (const failure of failures) {
            console.log(`  - ${failure}`);
        }
    }

    const percentage = (passed: number) =>
        `${((passed / cases.length) * 100).toFixed(1)}%`;

    console.log("\n========== EVALUATION SUMMARY ==========");
    console.log(`Schema:    ${schemaPassed}/${cases.length} (${percentage(schemaPassed)})`);
    console.log(`Behaviour: ${behaviourPassed}/${cases.length} (${percentage(behaviourPassed)})`);
    console.log(`Prompt:    ${PROMPT_VERSION}`);
    console.log("========================================\n");
}

runEvaluations().catch((error: unknown) => {
    console.error("Evaluation runner failed:", error);
    process.exitCode = 1;
});
