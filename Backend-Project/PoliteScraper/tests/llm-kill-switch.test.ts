
import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import enrichRouter from "../src/routes/enrich.js";


test("returns 503 when the LLM kill switch is disabled", async () => {
    const previousValue = process.env.LLM_ENABLED;
    process.env.LLM_ENABLED = "false";

    const app = express();
    app.use(express.json());
    app.use("/enrich", enrichRouter);

    const server = app.listen(0);

    try {
        await new Promise<void>((resolve) => {
            server.once("listening", resolve);
        });

        const address = server.address();

        if (!address || typeof address === "string") {
            throw new Error("Could not determine test server port");
        }

        const response = await fetch(
            `http://127.0.0.1:${address.port}/enrich`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    title: "Python Basics"
                })
            }
        );

        assert.equal(response.status, 503);

        assert.deepEqual(await response.json(), {
            message: "LLM service is currently disabled."
        });
    } finally {
        server.close();

        if (previousValue === undefined) {
            delete process.env.LLM_ENABLED;
        } else {
            process.env.LLM_ENABLED = previousValue;
        }
    }
});
