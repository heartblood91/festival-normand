import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { DemoNotice } from "@/components/demo/demo-notice"
import { Link } from "@/lib/i18n/routing"
import { DEMO_REVIEW_EXAMPLES, type DemoOutcome } from "@/lib/demo/review-examples"
import { DEMO_REVIEW_EVENT_SLUG, isDemoSite } from "@/lib/demo/site"
import { prisma } from "@/lib/prisma"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_SECONDARY, CONTAINER, HEADING_2, HEADING_3 } from "@/lib/ui/classes"

export const dynamic = "force-dynamic"

export const metadata: Metadata = { title: "Ce que devient un avis" }

const LATEST_REVIEWS = 10

const STATUS_LABEL = {
  APPROVED: "Publié",
  REJECTED: "Refusé",
  PENDING: "En attente de l'équipe",
} as const

const OUTCOME_LABEL: Record<DemoOutcome, string> = {
  published: "Pour un avis publié tout de suite",
  refused: "Pour un avis refusé",
  waiting: "Pour un avis laissé à l'équipe",
}

const sentAt = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Paris",
})

const decisionLine = (decidedBy: "AI" | "EDITOR" | null) => {
  if (decidedBy === "AI") return "Décision automatique (simulation)"
  return decidedBy === "EDITOR" ? "Décision de l'équipe" : "Personne n'a encore décidé"
}

const DemoReviewsPage = async () => {
  if (!isDemoSite()) notFound()
  const reviews = await prisma.eventReview.findMany({
    where: { event: { slug: DEMO_REVIEW_EVENT_SLUG } },
    orderBy: { createdAt: "desc" },
    take: LATEST_REVIEWS,
    select: {
      id: true,
      authorName: true,
      rating: true,
      comment: true,
      status: true,
      decidedBy: true,
      aiReason: true,
      createdAt: true,
    },
  })

  return (
    <>
      <DemoNotice>
        cette page n&apos;existe pas sur le vrai site, où seule l&apos;équipe voit ces décisions.
      </DemoNotice>
      <div className={cn(CONTAINER, "py-12 md:py-16")}>
        <h1 className="text-foreground font-display text-4xl font-medium text-balance md:text-5xl">
          Ce que devient un avis
        </h1>
        <p className="text-ed-bone text-ev-body mt-4 max-w-3xl text-pretty">
          Sur le vrai site, une intelligence artificielle lit chaque avis dès son envoi. Elle publie
          les avis sans problème, refuse la publicité, les insultes et les données personnelles, et
          laisse le reste à l&apos;équipe. Ici, sa réponse est simulée avec quelques mots-clés.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href={`/evenement/${DEMO_REVIEW_EVENT_SLUG}`} className={BUTTON_PRIMARY}>
            Écrire un avis
          </Link>
          <Link href="/demo/avis" prefetch={false} className={BUTTON_SECONDARY}>
            Actualiser cette page
          </Link>
        </div>

        <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-[3fr_2fr]">
          <section aria-labelledby="derniers-avis">
            <h2 id="derniers-avis" className={HEADING_2}>
              Les derniers avis reçus
            </h2>
            {reviews.length > 0 ? (
              <ul className="border-primary/15 divide-primary/15 mt-6 divide-y border-y">
                {reviews.map((review) => (
                  <li key={review.id} className="py-6">
                    <p className="text-foreground text-ev-data font-semibold">
                      {STATUS_LABEL[review.status]}
                    </p>
                    <p className="text-ed-bone text-ev-meta mt-1">
                      {decisionLine(review.decidedBy)}
                      {review.aiReason ? ` : ${review.aiReason}` : ""}
                    </p>
                    <p className="text-ed-bone text-ev-body mt-3 break-words">{review.comment}</p>
                    <p className="text-ed-mute text-ev-meta mt-2 break-words">
                      {review.authorName}, {review.rating}/5, {sentAt.format(review.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ed-bone text-ev-body mt-6">Aucun avis pour le moment.</p>
            )}
          </section>

          <section aria-labelledby="exemples">
            <h2 id="exemples" className={HEADING_2}>
              Des textes à copier
            </h2>
            <ul className="mt-6 space-y-6">
              {DEMO_REVIEW_EXAMPLES.map(({ outcome, rating, comment }) => (
                <li key={outcome}>
                  <h3 className={HEADING_3}>{OUTCOME_LABEL[outcome]}</h3>
                  <p className="text-ed-bone text-ev-body mt-2">{comment}</p>
                  <p className="text-ed-mute text-ev-meta mt-1">Note à choisir : {rating}</p>
                </li>
              ))}
            </ul>
            <p className="text-ed-mute text-ev-meta mt-6">
              Comme sur le vrai site, une même personne peut envoyer cinq avis par heure.
            </p>
          </section>
        </div>
      </div>
    </>
  )
}

export default DemoReviewsPage
