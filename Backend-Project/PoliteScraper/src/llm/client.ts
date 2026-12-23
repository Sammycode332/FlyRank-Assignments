
import Anthropic from "@anthropic-ai/sdk";
import {
    shouldRetry,
    getRetryDelay,
    getRetryAfterMs,
    withRetry
} from "./retry.js";

export type LLMCOMPLETION = {
    content: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    durationMs: number;
};

const MAX_RETRIES = 3;

export function createLLMClient(): Anthropic {
    const apiKey = process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
        throw new Error("Anthropic API key is missing");
    }

    return new Anthropic({
        apiKey,
        baseURL: process.env.LLM_BASE_URL,
        timeout: 30_000,
        maxRetries: 0
    });
}

export async function complete(
    systemPrompt: string,
    userInput: string
): Promise<LLMCOMPLETION> {
    const client = createLLMClient();
    const startTime = Date.now();
    const model = process.env.LLM_MODEL;

    if (!model) {
        throw new Error("LLM model is missing");
    }

    const response = await withRetry(
        () => client.messages.create({
            model,
            max_tokens: 1024,
            system: systemPrompt,
            messages: [
                {
                    role: "user",
                    content: userInput
                }
            ]
        }),
        MAX_RETRIES
    );

    const content = response.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("\n");

    if (!content.trim()) {
        throw new Error("LLM returned empty content");
    }

    return {
        content,
        model: response.model,
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        durationMs: Date.now() - startTime
    };
}
