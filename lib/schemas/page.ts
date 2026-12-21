import { z } from "zod"

export const PAGE_SLUG_PATTERN = /^[a-z0-9-]+$/

export const pageSchema = z.object({
  titleFr: z
    .string()
    .min(3, "Le titre doit contenir au moins 3 caractères")
    .max(200, "Le titre ne peut pas dépasser 200 caractères"),
  titleEn: z.string().optional().or(z.literal("")),
  slug: z
    .string()
    .min(2, "L'adresse doit contenir au moins 2 caractères")
    .max(200, "L'adresse ne peut pas dépasser 200 caractères")
    .regex(
      PAGE_SLUG_PATTERN,
      "L'adresse ne peut contenir que des lettres minuscules, des chiffres et des tirets"
    ),
  contentFr: z.string().min(10, "Le contenu doit contenir au moins 10 caractères"),
  contentEn: z.string().optional().or(z.literal("")),
})

export type PageFormData = z.infer<typeof pageSchema>
