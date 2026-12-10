import type { EnrichmentInput,EnrichmentOutput } from "../schemas/enrichment.js";
import { complete } from "../llm/client.js";
import { loadEnrichmentPrompt } from "../llm/prompt-loader.js";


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

export async function enrichBookLive(
    input: EnrichmentInput
): Promise<string> {
    const prompt = await loadEnrichmentPrompt();

    const userInput = JSON.stringify(input);

    const response = await complete(prompt, userInput);

    return response;
}