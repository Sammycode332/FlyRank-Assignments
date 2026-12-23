import { Router } from "express";
import type { Request, Response } from "express";
import { EnrichmentRepairError } from "../llm/response-parser.js";
import {
    enrichmentInputSchema,
    enrichmentOutputSchema
} from "../schemas/enrichment.js";
import Anthropic from "@anthropic-ai/sdk";
import { enrichBook,enrichBookLive } from "../services/enrichment.js";
const router = Router();

router.post("/", async (req: Request, res: Response) => {
   const result = enrichmentInputSchema.safeParse(req.body);
   try{
   if(!result.success){
    return res.status(400).json({
        message:"Invalid input",
        errors: result.error.issues})
   }
   if (process.env.LLM_ENABLED === "false") {
    return res.status(503).json({
        message: "LLM service is currently disabled."
    });
    }
    const isLive = process.env.LLM_STUB === "0"

    if(isLive){
        const response = await enrichBookLive(result.data)

        return res.status(200).json(response)
    }

    const enrichedBook = await enrichBook(result.data);
    const output = enrichmentOutputSchema.safeParse(enrichedBook)

    if(!output.success){
        return res.status(500).json({
            message: "Invalid enrichment output"
        })
    }
    return res.status(200).json(output.data)
   }catch(error){
    if(error instanceof EnrichmentRepairError){
        return res.status(422).json({
            message: "Enrichment failed after one repair attempt. Invalid output has been quarantined"
        })
        
    }
    if (error instanceof Anthropic.APIConnectionTimeoutError){
        return res.status(504).json({
            message: "The AI provider took too long to respond. Please try again"
        })
    }
    console.error("Enrichment failed:",error);

    return res.status(500).json({
        message: "Enrichment failed"
    })
}
});


export default router;