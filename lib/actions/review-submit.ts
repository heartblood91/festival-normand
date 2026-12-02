"use server"

import { after } from "next/server"
import { prisma } from "@/lib/prisma"
import { clientKey, createRateLimiter } from "@/lib/rate-limit"
import { verifyTurnstile } from "@/lib/turnstile"
import {
  reviewErrors,
  reviewSchema,
  type ReviewField,
  type ReviewFieldError,
} from "@/lib/schemas/review"
import { publicEventWhere } from "@/lib/queries/visibility"
import { adviseOnReview } from "@/lib/reviews/advise"
import { reviewWindow } from "@/lib/reviews/window"
import { locales, type Locale } from "@/lib/i18n/config"

export type ReviewSubmitResult = {
  status: "idle" | "sent" | "invalid" | "error" | "limited" | "closed" | "unverified"
  errors?: Partial<Record<ReviewField, ReviewFieldError>>
}

const isRateLimited = createRateLimiter({ name: "review", windowMs: 60 * 60_000, max: 5 })

/**
 * Public, anonymous: queues a review while the event's review window is open
 * (first day to 30 days after the last). The editor preview of the page never
 * changes this: only the real dates count.
 */
export const submitEventReview = async (
  slug: string,
  locale: string,
  _prev: ReviewSubmitResult,
  formData: FormData
): Promise<ReviewSubmitResult> => {
  // Bots filling the hidden field get the same answer as people.
  if (formData.get("website")) return { status: "sent" }

  const parsed = reviewSchema.safeParse({
    authorName: formData.get("authorName") ?? "",
    rating: formData.get("rating") ?? "",
    comment: formData.get("comment") ?? "",
  })
  if (!parsed.success) return { status: "invalid", errors: reviewErrors(parsed.error.issues) }

  try {
    const now = new Date()
    const event = await prisma.event.findFirst({
      where: { AND: [{ slug }, await publicEventWhere(now)] },
      select: { id: true, dateStart: true, dateEnd: true },
    })
    if (!event) return { status: "error" }
    if (reviewWindow(event.dateStart, event.dateEnd, now).state !== "open") {
      return { status: "closed" }
    }

    const client = await clientKey()
    if (!(await verifyTurnstile(formData, client))) return { status: "unverified" }
    if (await isRateLimited(client)) return { status: "limited" }

    const review = await prisma.eventReview.create({
      data: {
        eventId: event.id,
        ...parsed.data,
        locale: locales.includes(locale as Locale) ? locale : "fr",
      },
      select: { id: true },
    })
    after(() => adviseOnReview(review.id, { decide: true }))
    return { status: "sent" }
  } catch (error) {
    console.error("Review submission failed:", error)
    return { status: "error" }
  }
}
