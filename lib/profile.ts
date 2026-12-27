import { z } from "zod";
import { CITIES } from "./auth.ts";
export const profile = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string().toLowerCase()).default([]),
  city: z.string().refine((c) => c in CITIES, "Unsupported city"),
  budget: z.number().int().positive().default(500),
});
