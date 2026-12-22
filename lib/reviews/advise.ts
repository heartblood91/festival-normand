// Not a server action: reachable only from code that already decided the call
// is legitimate (a fresh public submission or an editor's request).
import { prisma } from "@/lib/prisma"
import { isAiConfigured } from "@/lib/ai/client"
import { moderateReview } from "@/lib/ai/moderate-review"
import { expirePublicDataNow } from "@/lib/revalidate-public"
import { autoDecision } from "@/lib/reviews/auto-moderation"
import { simulateModeration } from "@/lib/reviews/demo-moderation"
import { DEMO_REVIEW_EVENT_SLUG, isDemoSite } from "@/lib/demo/site"

export type AdviceOutcome = "failed" | "advised" | "APPROVED" | "REJECTED"

/**
 * Stores the model's advice. With `decide` (a fresh submission), a clear case is
 * also published or refused in the AI's name, unless someone decided meanwhile.
 * Failures leave the review pending for an editor.
 */
export const adviseOnReview = async (
  reviewId: string,
  { decide = false }: { decide?: boolean } = {}
): Promise<AdviceOutcome> => {
  if (!isAiConfigured() && !isDemoSite()) return "failed"
  const review = await prisma.eventReview.findUnique({
    where: { id: reviewId },
    select: {
      authorName: true,
      rating: true,
      comment: true,
      event: { select: { slug: true, titleFr: true } },
    },
  })
  if (!review) return "failed"
  // The demo event always gives the announced outcomes, whatever AI the server has.
  const simulated =
    isDemoSite() && (!isAiConfigured() || review.event.slug === DEMO_REVIEW_EVENT_SLUG)
  try {
    const advice = simulated
      ? simulateModeration(review)
      : await moderateReview({
          eventTitle: review.event.titleFr,
          authorName: review.authorName,
          rating: review.rating,
          comment: review.comment,
        })
    if (!advice) return "failed"
    const now = new Date()
    await prisma.eventReview.update({
      where: { id: reviewId },
      data: {
        aiVerdict: advice.verdict,
        aiReason: advice.reason || null,
        aiConfidence: advice.confidence,
        aiCategory: advice.category,
        aiModel: advice.model,
        aiAdvisedAt: now,
      },
    })
    const decision = decide ? autoDecision(review, advice) : null
    if (!decision) return "advised"

    const { count } = await prisma.eventReview.updateMany({
      where: { id: reviewId, status: "PENDING", decidedBy: null },
      data: {
        status: decision,
        decidedBy: "AI",
        decidedById: null,
        decidedByName: null,
        moderatedAt: now,
      },
    })
    if (!count) return "advised"
    if (decision === "APPROVED") {
      const expired = await expirePublicDataNow("reviews").catch((error) => {
        console.error("Review moderation: cache refresh failed:", error)
        return true
      })
      if (!expired) console.warn("Review moderation: the event page shows the review within a day")
    }
    return decision
  } catch (error) {
    console.error("Review moderation failed:", error instanceof Error ? error.message : error)
    return "failed"
  }
}
