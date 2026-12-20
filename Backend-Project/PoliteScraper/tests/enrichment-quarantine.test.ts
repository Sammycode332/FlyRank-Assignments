import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { enrichBookLive } from "../src/services/enrichment.js";
import { EnrichmentRepairError } from "../src/llm/response-parser.js";

test("quarantines output when the LLM repair also fails", async () => {
    let requestCount = 0;

    const invalidOutput = JSON.stringify({
        category: "space_opera",
        summary: "A book about space exploration.",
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
                object: "chat.completion",
                created: Date.now(),
                model: "mock-model",
                choices: [{
                    index: 0,
                    message: {
                        role: "assistant",
                        content: invalidOutput
                    },
                    finish_reason: "stop"
                }]
            }));
        });
    });

    const directory = await mkdtemp(join(tmpdir(), "enrichment-"));
    const originalDirectory = process.cwd();

    const previousEnvironment = {
        apiKey: process.env.OPENROUTER_API_KEY,
        baseURL: process.env.LLM_BASE_URL,
        model: process.env.LLM_MODEL,
        stub: process.env.LLM_STUB
    };

    try {
        await new Promise<void>(resolve => {
            mockServer.listen(0, "127.0.0.1", resolve);
        });

        const address = mockServer.address();

        assert.ok(address && typeof address !== "string");

        process.chdir(directory);

        process.env.OPENROUTER_API_KEY = "mock-key";
        process.env.LLM_BASE_URL = `http://127.0.0.1:${address.port}/v1`;
        process.env.LLM_MODEL = "mock-model";
        process.env.LLM_STUB = "0";

        await assert.rejects(
            () => enrichBookLive({
                title: "Space Exploration",
                description: "A book about space travel."
            }),
            EnrichmentRepairError
        );

        assert.equal(requestCount, 2);

        const content = await readFile(
            join(directory, "logs", "quarantine.jsonl"),
            "utf-8"
        );

        const record = JSON.parse(content.trim());

        assert.equal(record.input.title, "Space Exploration");
        assert.equal(record.original_output, invalidOutput);
        assert.equal(record.raw_output, invalidOutput);
        assert.ok(record.validation_error.length > 0);
        assert.equal(record.prompt_version, "v1");
    } finally {
        process.chdir(originalDirectory);

        if (previousEnvironment.apiKey === undefined) {
            delete process.env.OPENROUTER_API_KEY;
        } else {
            process.env.OPENROUTER_API_KEY = previousEnvironment.apiKey;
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

        if (previousEnvironment.stub === undefined) {
            delete process.env.LLM_STUB;
        } else {
            process.env.LLM_STUB = previousEnvironment.stub;
        }

        await new Promise<void>((resolve, reject) => {
            mockServer.close(error => {
                if (error) reject(error);
                else resolve();
            });
        });

        await rm(directory, { recursive: true, force: true });
    }
});