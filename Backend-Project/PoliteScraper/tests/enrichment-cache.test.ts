import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { enrichBookLive } from "../src/services/enrichment.js";

test("reuses cached output without calling the LLM again", async () => {
    let requestCount = 0;

    const validOutput = JSON.stringify({
        category: "technology",
        summary: "A book about learning Python programming.",
        quality_flags: [],
        confidence: 0.9,
        needs_review: false
    });

    const mockServer = createServer((req, res) => {
        requestCount++;

        let body = "";

        req.on("data", chunk => {
            body += chunk;
        });

        req.on("end", () => {
            res.writeHead(200, {
                "Content-Type": "application/json"
            });

            res.end(JSON.stringify({
                id: "mock-response",
                type: "message",
                role: "assistant",
                model: "mock-model",
                content: [{
                    type: "text",
                    text: validOutput
                }],
                stop_reason: "end_turn",
                stop_sequence: null,
                usage: {
                    input_tokens: 100,
                    output_tokens: 50
                }
            }));
        });
    });

    const previousEnvironment = {
        apiKey: process.env.ANTHROPIC_API_KEY,
        baseURL: process.env.LLM_BASE_URL,
        model: process.env.LLM_MODEL
    };

    try {
        await new Promise<void>(resolve => {
            mockServer.listen(0, "127.0.0.1", resolve);
        });

        const address = mockServer.address();

        assert.ok(address && typeof address !== "string");

        process.env.ANTHROPIC_API_KEY = "mock-key";
        process.env.LLM_BASE_URL = `http://127.0.0.1:${address.port}`;
        process.env.LLM_MODEL = "claude-haiku-5-5";

        const input = {
            title: "Cache Test - Python Programming",
            description: "A beginner's guide to Python programming."
        };

        const firstResult = await enrichBookLive(input);

        assert.equal(requestCount, 1);

        const secondResult = await enrichBookLive(input);

        assert.equal(requestCount, 1);
        assert.deepEqual(secondResult, firstResult);
    } finally {
        if (previousEnvironment.apiKey === undefined) {
            delete process.env.ANTHROPIC_API_KEY;
        } else {
            process.env.ANTHROPIC_API_KEY = previousEnvironment.apiKey;
        }

        if (previousEnvironment.baseURL === undefined) {
            delete process.env.LLM_BASE_URL;
        } else {
            process.env.LLM_BASE_URL = previousEnvironment.baseURL;
        }

        if (previousEnvironment.model === undefined) {
            delete process.env.LLM_MODEL;
        } else {
            process.env.LLM_MODEL = previousEnvironment.model;
        }

        await new Promise<void>((resolve, reject) => {
            mockServer.close(error => {
                if (error) reject(error);
                else resolve();
            });
        });
    }
});