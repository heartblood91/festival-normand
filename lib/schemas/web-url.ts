import { z } from "zod"

// z.url() alone accepts javascript:, data: or file: links.
export const webUrlSchema = z
  .string()
  .trim()
  .url("URL invalide")
  .refine((value) => /^https?:\/\//i.test(value), "Le lien doit commencer par https://")
