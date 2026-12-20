import { appendFile,mkdir } from "node:fs/promises";

import {dirname,resolve} from "node:path";
import type { EnrichmentInput } from "../schemas/enrichment.js";
import { input } from "zod";


export interface QuarantineRecord{
    timestamp: string;
    input: EnrichmentInput;
    original_output: string;
    raw_output: string;
    validation_error: string;
    prompt_version: string;
}

export async function writeQuarantine(
    record: QuarantineRecord,
    logPath = resolve(process.cwd(),"logs/quarantine.jsonl")
): Promise<void>{
    await mkdir(dirname(logPath),{recursive: true});

    await appendFile(
        logPath,
        `${JSON.stringify(record)}\n`,
        "utf-8"
    )
}