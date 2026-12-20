import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeQuarantine } from "../src/llm/quarantine.js";

test("writes a quarantine record to JSONL", async () => {
    const directory = await mkdtemp(join(tmpdir(), "quarantine-"));
    const logPath = join(directory, "logs", "quarantine.jsonl");

    try {
        await writeQuarantine({
            timestamp: new Date().toISOString(),
            input: {
                title: "Test Book",
                description: "A test description",
                price: 20
            },
            original_output: "invalid original response",
            raw_output: "invalid repaired response",
            validation_error: "Invalid category",
            prompt_version: "v1"
        }, logPath);

        const content = await readFile(logPath, "utf-8");
        const record = JSON.parse(content.trim());

        assert.equal(record.original_output, "invalid original response");
        assert.equal(record.raw_output, "invalid repaired response");
        assert.equal(record.validation_error, "Invalid category");
        assert.equal(record.prompt_version, "v1");
        assert.equal(record.input.title, "Test Book");
    } finally {
        await rm(directory, { recursive: true, force: true });
    }
});

test("appends multiple quarantine records", async () => {
    const directory = await mkdtemp(join(tmpdir(), "quarantine-"));
    const logPath = join(directory, "quarantine.jsonl");

    const record = {
        timestamp: new Date().toISOString(),
        input: { title: "Test Book" },
        original_output: "first",
        raw_output: "second",
        validation_error: "Invalid output",
        prompt_version: "v1"
    };

    try {
        await writeQuarantine(record, logPath);
        await writeQuarantine(record, logPath);

        const content = await readFile(logPath, "utf-8");
        const lines = content.trim().split("\n");

        assert.equal(lines.length, 2);
        assert.equal(JSON.parse(lines[0]).raw_output, "second");
        assert.equal(JSON.parse(lines[1]).raw_output, "second");
    } finally {
        await rm(directory, { recursive: true, force: true });
    }
});
