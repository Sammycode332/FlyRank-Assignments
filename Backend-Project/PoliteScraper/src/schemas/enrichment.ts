import { z } from "zod";

export const enrichmentInputSchema = z.object({
    title: z.string().min(1).max(300),
    description: z.string().max(5000).optional(),
    price: z.number().min(0).optional(),
    rating: z.int().min(1).max(5).optional()
});

export const enrichmentOutputSchema = z.strictObject({
    category: z.enum([
        "technology",
        "science",
        "business",
        "fiction",
        "history",
        "self_help",
        "education",
        "arts",
        "other"
    ]),
    summary: z.string().trim().min(1),
    quality_flags: z.array(z.enum([
        "missing_description",
        "insufficient_information",
        "ambiguous_category",
        "contradictory_information"
    ])),
    confidence: z.number().min(0).max(1),
    needs_review: z.boolean()
});

export type EnrichmentInput = z.infer<typeof enrichmentInputSchema>;

export type EnrichmentOutput = z.infer<typeof enrichmentOutputSchema>;