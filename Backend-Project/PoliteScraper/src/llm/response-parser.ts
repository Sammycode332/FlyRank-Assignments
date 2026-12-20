import { enrichmentOutputSchema } from "../schemas/enrichment.js";

import type { EnrichmentOutput } from "../schemas/enrichment.js";

export class EnrichmentRepairError extends Error{
    constructor(
        public readonly originalOutput: string,
        public readonly failedOutput: string,
        public readonly validationError: string
    ){
        super("LLM response remained invalid after one repair attempt")
        this.name = "EnrichmentRepairError"
    }
}
export function cleanLLMResponse(raw: string): string {

    let cleaned = raw.trim()

    if (cleaned.startsWith("```") && cleaned.endsWith("```")){
        if(cleaned.startsWith("```json")){
            cleaned = cleaned.slice(7)
        }else{
            cleaned = cleaned.slice(3)
        }
        cleaned = cleaned.slice(0,-3)
    }
    return cleaned.trim()
}
export function parseLLMResponse(raw: string): unknown {
    const cleaned = cleanLLMResponse(raw);

    try {
        const parsed: unknown = JSON.parse(cleaned);
        return parsed;

    } catch (error) {
        throw new Error("LLM returned invalid JSON");
    }
}

export function validateLLMResponse(raw: string): EnrichmentOutput{
    const parsed = parseLLMResponse(raw)

    const result = enrichmentOutputSchema.safeParse(parsed);

    if(!result.success){
        throw new Error(JSON.stringify(result.error.issues))
    }

    return result.data
}

export async function validateWithRepair(
    raw: string,
    repair:(error: string)=> Promise<string>
): Promise<EnrichmentOutput>{
    try{
        return validateLLMResponse(raw);
    }catch(error){
        const validationError = error instanceof Error ?
        error.message: "Unknown validation error"

        const repairedResponse = await repair(validationError)

        try {
            return validateLLMResponse(repairedResponse);
        } catch (finalError) {
            throw new EnrichmentRepairError(
                raw,
                repairedResponse,
                finalError instanceof Error ? finalError.message : "Unknown validation error"
            )
        }
    }
}