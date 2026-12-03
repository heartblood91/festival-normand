import { z } from "zod"
import { webUrlSchema } from "@/lib/schemas/web-url"

export const partnerSchema = z.object({
  nameFr: z
    .string()
    .min(2, "Le nom doit contenir au moins 2 caractères")
    .max(100, "Le nom ne peut pas dépasser 100 caractères"),
  nameEn: z.string().optional().or(z.literal("")),
  logo: z.string().optional().or(z.literal("")),
  website: webUrlSchema.optional().or(z.literal("")),
  order: z.coerce.number().int().min(0).default(0),
})

export type PartnerFormData = z.infer<typeof partnerSchema>
