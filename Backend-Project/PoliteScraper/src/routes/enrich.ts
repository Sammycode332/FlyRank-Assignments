import { Router } from "express";
import type { Request, Response } from "express";

import {
    enrichmentInputSchema,
    enrichmentOutputSchema
} from "../schemas/enrichment.js";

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
    const isLive = process.env.LLM_STUB === "0"

    if(isLive){
        const response = await enrichBookLive(result.data)

        return res.status(200).type("text/plain").send(response)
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
    console.error("Enrichment failed:",error)
    return res.status(500).json({
        message:"Enrichment failed"
    })
}
});


export default router;