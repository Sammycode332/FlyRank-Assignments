
import Anthropic from "@anthropic-ai/sdk";

const apiKey = process.env.ANTHROPIC_API_KEY;
const model = process.env.LLM_MODEL;

if (!apiKey || !model) {
    throw new Error("Missing Anthropic environment variable");
}

const client = new Anthropic({
    apiKey,
    maxRetries: 0,
    timeout: 30_000
});

const response = await client.messages.create({
    model,
    max_tokens: 20,
    system: "Respond with exactly the word ready",
    messages: [
        {
            role: "user",
            content: "Are you ready?"
        }
    ]
});

const content = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");

console.log(content);
