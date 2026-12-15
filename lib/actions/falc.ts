"use server"

import { z } from "zod"
import { requireRole } from "@/lib/rbac"
import { AI_UNAVAILABLE, describeAiError, isAiConfigured } from "@/lib/ai/client"
import { generateFalc } from "@/lib/ai/falc"
import { actionErrorMessage, requireEventsInScope } from "@/lib/department-scope"
import { PRICING_TYPES } from "@/lib/events/pricing"

const optionalText = (max: number) => z.string().trim().max(max).nullish()
const optionalTime = z
  .string()
  .regex(/^\d{2}:\d{2}$/)
  .nullish()
  .or(z.literal(""))

// The form's current values: an editor may generate before saving a new event.
const falcInputSchema = z.object({
  eventId: z.string().min(1).max(64).nullish(),
  title: z.string().trim().min(1).max(300),
  descriptionFr: z.string().trim().min(10).max(50_000),
  dateStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dateEnd: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullish()
    .or(z.literal("")),
  timeStart: optionalTime,
  timeEnd: optionalTime,
  location: optionalText(300),
  city: optionalText(200),
  pricingType: z.enum(PRICING_TYPES),
  childrenPricingType: z.enum(PRICING_TYPES),
  childrenPriceMin: z.number().min(0).max(10_000).nullish(),
  childrenPriceMax: z.number().min(0).max(10_000).nullish(),
  pricingFr: optionalText(500),
  accessible: z.boolean(),
})

export type FalcInput = z.input<typeof falcInputSchema>

export type FalcResult =
  | {
      success: true
      html: string
      /** Numbers found nowhere in the event: the editor checks them before saving. */
      numbersToCheck: string[]
    }
  | { success: false; message: string }

/** Proposes an easy-to-read (FALC) version; nothing is saved until the editor saves the form. */
export const generateFalcDescription = async (input: FalcInput): Promise<FalcResult> => {
  const user = await requireRole("EDITOR")
  const parsed = falcInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      message: "Renseignez le titre, la description en français et la date de début.",
    }
  }
  const { eventId, ...facts } = parsed.data
  try {
    if (eventId) await requireEventsInScope(user, [eventId])
  } catch (error) {
    return { success: false, message: actionErrorMessage(error) }
  }
  if (!isAiConfigured()) return { success: false, message: AI_UNAVAILABLE }

  try {
    const { html, unknownNumbers } = await generateFalc(facts, {
      eventId: eventId ?? null,
      userId: user.id,
    })
    if (!html) {
      return { success: false, message: "L'IA n'a pas proposé de texte utilisable. Réessayez." }
    }
    return {
      success: true,
      html,
      numbersToCheck: unknownNumbers,
    }
  } catch (error) {
    return { success: false, message: describeAiError(error) }
  }
}
