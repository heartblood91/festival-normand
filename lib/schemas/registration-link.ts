import { z } from "zod"
import { webUrlSchema } from "@/lib/schemas/web-url"

// A department's registration URL — empty string means "not configured yet".
export const registrationLinkUrlSchema = webUrlSchema.or(z.literal(""))
