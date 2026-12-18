import type {
    EnrichmentInput,
    EnrichmentOutput
} from "../schemas/enrichment.js";

export function enforceEnrichmentRules(
    input: EnrichmentInput,
    output: EnrichmentOutput
): EnrichmentOutput {

    const quality_flags = [...output.quality_flags];

    const description = input.description?.trim()
    if(!description && !quality_flags.includes("missing_description")){
        quality_flags.push("missing_description")
    }

    const needs_review = output.confidence < 0.5 || quality_flags.length > 0;

    return {
        ...output,
        quality_flags,
        needs_review
    };
}