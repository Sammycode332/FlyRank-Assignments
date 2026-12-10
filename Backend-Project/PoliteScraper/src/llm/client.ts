import OpenAI from "openai";

export function createLLMClient(): OpenAI {
    const apiKey = process.env.OPENROUTER_API_KEY;
    const baseURL = process.env.LLM_BASE_URL;

    if (!apiKey) {
        throw new Error("LLM API key is missing");
    }

    if (!baseURL) {
        throw new Error("LLM base URL is missing");
    }

    return new OpenAI({
        apiKey,
        baseURL,
        timeout:30_000,
        maxRetries:0
    });
}

export async function complete(
    systemPrompt: string,
    userInput: string
): Promise<string> {

    const client = createLLMClient();

    const llm = process.env.LLM_MODEL;

    if (!llm) {
        throw new Error("LLM model is missing");
    }

    const response = await client.chat.completions.create({
        model: llm,
        messages: [
            {
                role: "system",
                content: systemPrompt
            },
            {
                role: "user",
                content: userInput
            }
        ],
        temperature: 0
    });

    const content = response.choices[0]?.message.content;

    if (!content || !content.trim()) {
        throw new Error("LLM returned empty content");
    }

    return content;
}