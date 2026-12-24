import { readFile } from "node:fs/promises";

export const PROMPT_VERSION =
    process.env.PROMPT_VERSION === "v2" ? "v2" : "v1";

export async function loadEnrichmentPrompt(): Promise<string> {
    const promptPath = new URL(
        `../../prompts/book-enrichment-${PROMPT_VERSION}.md`,
        import.meta.url
    );

    const prompt = await readFile(promptPath, "utf-8");

    if (!prompt.trim()) {
        throw new Error("Enrichment prompt is empty");
    }

    return prompt;
}