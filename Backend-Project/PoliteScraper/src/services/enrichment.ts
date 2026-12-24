import type { EnrichmentInput,EnrichmentOutput } from "../schemas/enrichment.js";
import { complete } from "../llm/client.js";
import { loadEnrichmentPrompt } from "../llm/prompt-loader.js";
import { validateWithRepair,EnrichmentRepairError} from "../llm/response-parser.js";
import { enforceEnrichmentRules } from "./enrichment-rules.js";
import { writeQuarantine } from "../llm/quarantine.js";
import { PROMPT_VERSION } from "../llm/prompt-loader.js";
import { createHash } from "node:crypto";
const enrichmentCache = new Map<string, EnrichmentOutput>();
const MAX_CACHE_ENTRIES = 500;

function getCacheKey(input: EnrichmentInput): string {
    return createHash("sha256")
        .update(JSON.stringify({
            prompt_version: PROMPT_VERSION,
            input
        }))
        .digest("hex");
}

function cloneOutput(output: EnrichmentOutput): EnrichmentOutput {
    return JSON.parse(JSON.stringify(output)) as EnrichmentOutput;
}
export async function enrichBook(
    input: EnrichmentInput
): Promise<EnrichmentOutput> {
    
    const isStub = process.env.LLM_STUB === "1"
    if (!isStub) {
    throw new Error("Live LLM mode is not implemented yet");
}
    const category: EnrichmentOutput["category"] ="other"
    const description = input.description?.trim();
    const summary = description || `A book titled "${input.title}".`;
    const quality_flags: EnrichmentOutput["quality_flags"] =["insufficient_information"]
    if (!description) {
    quality_flags.push("missing_description");
}
    const confidence: EnrichmentOutput["confidence"] =0.3
    const needs_review = confidence < 0.5 || quality_flags.length > 0;
    return {
    category,
    summary,
    quality_flags,
    confidence,
    needs_review
};
}
function logLLMUsage(
    usage: Awaited<ReturnType<typeof complete>>,
    isRepair: boolean
): void {
    console.log(JSON.stringify({
        prompt_version: PROMPT_VERSION,
        model: usage.model,
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        duration_ms: usage.durationMs,
        repair: isRepair
    }));
}
export async function enrichBookLive(
    input: EnrichmentInput
): Promise<EnrichmentOutput> {
    const prompt = await loadEnrichmentPrompt();
    const userInput = JSON.stringify(input);

    const cacheKey = getCacheKey(input);
    const cachedOutput = enrichmentCache.get(cacheKey);
    
    if (cachedOutput) {
        console.log("LLM cache hit");
        return cloneOutput(cachedOutput);
    }
    const response = await complete(prompt, userInput);
    logLLMUsage(response, false);
    try {
        const validatedOutput = await validateWithRepair(
            response.content,
            async (validationError) => {
                const repairPrompt = `${prompt}

Your previous response failed validation.

Correct the response using the validation errors provided.
Return ONLY valid JSON matching the required output schema.
Do not include Markdown fences or explanations.
Do not invent information that is not present in the original input.`;

                const repairInput = JSON.stringify({
                    original_input: input,
                    invalid_response: response.content,
                    validation_errors: validationError
                });

                const repairResponse = await complete(repairPrompt, repairInput);

                logLLMUsage(repairResponse, true);
                return repairResponse.content;
            }
        );

        const finalOutput = enforceEnrichmentRules(input, validatedOutput);

        if (enrichmentCache.size >= MAX_CACHE_ENTRIES) {
            const oldestKey = enrichmentCache.keys().next().value;
        
            if (oldestKey !== undefined) {
                enrichmentCache.delete(oldestKey);
            }
        }
        
        enrichmentCache.set(cacheKey, cloneOutput(finalOutput));
        
        return finalOutput;

    } catch (error) {
        if (error instanceof EnrichmentRepairError) {
            try {
                await writeQuarantine({
                    timestamp: new Date().toISOString(),
                    input,
                    original_output: error.originalOutput,
                    raw_output: error.failedOutput,
                    validation_error: error.validationError,
                    prompt_version: PROMPT_VERSION
                });
            } catch (logError) {
                console.error("Failed to write quarantine record:", logError);
            }
        }

        throw error;
    }
}