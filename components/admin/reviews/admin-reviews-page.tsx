"use client"

import { useState } from "react"
import { Link, useRouter } from "@/lib/i18n/routing"
import {
  Bot,
  Check,
  CheckCheck,
  ExternalLink,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { AdminPagination } from "@/components/admin/shared/admin-pagination"
import {
  confirmAiDecisions,
  deleteReview,
  requestReviewAdvice,
  setReviewsStatus,
  type AdminReview,
  type AdminReviews,
  type ReviewActionResult,
  type ReviewFilters,
} from "@/lib/actions/reviews"
import { cn } from "@/lib/utils"

/** URL parameters understood by the page, already validated. */
export type ReviewQuery = {
  statut?: string
  decision?: string
  q?: string
  evenement?: string
  departement?: string
  du?: string
  au?: string
}

type AdminReviewsPageProps = AdminReviews & {
  status: ReviewFilters["status"]
  query: ReviewQuery
  departments: { code: string; name: string }[]
  /** Model names only reach admins; editors read "IA". */
  isAdmin: boolean
}

const TABS: { status: ReviewFilters["status"]; param?: string; label: string }[] = [
  { status: "PENDING", label: "À valider" },
  { status: "APPROVED", param: "publies", label: "Publiés" },
  { status: "REJECTED", param: "refuses", label: "Refusés" },
  { status: "ALL", param: "tous", label: "Tous" },
]

const EMPTY: Record<ReviewFilters["status"], string> = {
  PENDING: "Aucun avis en attente : tout est à jour.",
  APPROVED: "Aucun avis publié pour ces critères.",
  REJECTED: "Aucun avis refusé pour ces critères.",
  ALL: "Aucun avis pour ces critères.",
}

const STATUS_LABELS: Record<AdminReview["status"], string> = {
  PENDING: "En attente",
  APPROVED: "Publié",
  REJECTED: "Refusé",
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Paris",
})

const ADVICE = {
  approve: {
    label: "à publier",
    className: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200",
  },
  reject: { label: "à refuser", className: "border-red-400/40 bg-red-500/10 text-red-200" },
  doubt: { label: "à vérifier", className: "border-amber-400/40 bg-amber-500/10 text-amber-200" },
} as const

const CATEGORY_LABELS: Record<string, string> = {
  spam: "publicité ou coordonnées",
  abuse: "propos injurieux",
  "personal-data": "données personnelles",
  "off-topic": "hors sujet",
  political: "contenu politique",
  other: "autre motif",
}

const FIELD_CLASS =
  "min-h-11 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

const hrefFor = (query: ReviewQuery) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value)
  const search = params.toString()
  return search ? `/admin/reviews?${search}` : "/admin/reviews"
}

const AiAdvice = ({
  review,
  aiConfigured,
  isAdmin,
}: {
  review: AdminReview
  aiConfigured: boolean
  isAdmin: boolean
}) => {
  if (!review.aiVerdict) {
    return (
      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        <Bot className="size-4 shrink-0" aria-hidden="true" />
        {aiConfigured ? "Pas encore d'avis de l'IA." : "IA indisponible : relecture manuelle."}
      </p>
    )
  }
  // Unknown stored values are shown as doubts rather than hidden.
  const advice = ADVICE[review.aiVerdict as keyof typeof ADVICE] ?? ADVICE.doubt
  const details = [
    review.aiCategory && review.aiVerdict === "reject" ? CATEGORY_LABELS[review.aiCategory] : null,
    review.aiConfidence !== null ? `confiance ${Math.round(review.aiConfidence * 100)} %` : null,
    isAdmin && review.aiModel ? review.aiModel : null,
  ].filter(Boolean)
  return (
    <p
      className={cn("flex items-start gap-2 rounded-md border px-3 py-2 text-sm", advice.className)}
    >
      <Bot className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        <strong>IA : {advice.label}</strong>
        {details.length ? <> ({details.join(", ")})</> : null}
        {review.aiReason ? <> — {review.aiReason}</> : null}
      </span>
    </p>
  )
}

const Decision = ({ review }: { review: AdminReview }) => {
  if (review.status === "PENDING" || !review.decidedBy) {
    return <span className="text-muted-foreground">{STATUS_LABELS[review.status]}</span>
  }
  const when = review.moderatedAt ? ` le ${dateFormat.format(new Date(review.moderatedAt))}` : ""
  const who = review.decidedBy === "AI" ? "l'IA" : (review.decidedByName ?? "l'équipe")
  return (
    <span
      className={review.status === "APPROVED" ? "text-emerald-300" : "text-red-300"}
    >{`${STATUS_LABELS[review.status]} par ${who}${when}`}</span>
  )
}

export const AdminReviewsPage = ({
  status,
  query,
  departments,
  isAdmin,
  reviews,
  totals,
  page,
  totalPages,
  event,
  aiConfigured,
}: AdminReviewsPageProps) => {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [search, setSearch] = useState(query.q ?? "")
  const refinements = [query.decision, query.departement, query.du, query.au].filter(Boolean).length
  const [moreFilters, setMoreFilters] = useState(refinements > 0)

  const visibleIds = reviews.map((review) => review.id)
  const selection = selected.filter((id) => visibleIds.includes(id))
  const allSelected = reviews.length > 0 && selection.length === reviews.length
  const selectedReviews = reviews.filter((review) => selection.includes(review.id))
  const aiDecided = selectedReviews.filter(
    (review) => review.decidedBy === "AI" && review.status !== "PENDING"
  ).length

  const run = async (action: () => Promise<ReviewActionResult>) => {
    setBusy(true)
    const result = await action()
    setBusy(false)
    if (result.success) {
      toast.success(result.message)
      setSelected([])
      router.refresh()
    } else {
      toast.error(result.message)
    }
  }

  const toggle = (id: string, checked: boolean) =>
    setSelected((current) => (checked ? [...current, id] : current.filter((item) => item !== id)))

  const applyFilters = (form: HTMLFormElement) => {
    const data = new FormData(form)
    router.push(
      hrefFor({
        statut: query.statut,
        evenement: query.evenement,
        q: String(data.get("q") ?? "").trim() || undefined,
        decision: String(data.get("decision") ?? "") || undefined,
        departement: String(data.get("departement") ?? "") || undefined,
        du: String(data.get("du") ?? "") || undefined,
        au: String(data.get("au") ?? "") || undefined,
      })
    )
  }

  const hasFilters = Boolean(
    query.q || query.decision || query.departement || query.du || query.au || query.evenement
  )

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="mb-6">
        <h1 className="font-serif text-2xl font-bold text-amber-500">Avis visiteurs</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {aiConfigured
            ? "L'IA publie les avis clairement acceptables et refuse le spam ou les insultes évidents. Les autres attendent votre décision, et vous pouvez revenir sur chaque décision."
            : "IA indisponible : chaque avis attend votre décision avant d'être publié."}
        </p>
      </div>

      <nav aria-label="Statut des avis" className="mb-4">
        <ul className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const current = tab.status === status
            const count =
              tab.status === "ALL"
                ? totals.PENDING + totals.APPROVED + totals.REJECTED
                : totals[tab.status]
            return (
              <li key={tab.status}>
                <Link
                  href={hrefFor({ ...query, statut: tab.param })}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none",
                    current
                      ? "border-amber-500 bg-amber-500/15 text-amber-300"
                      : "border-white/10 bg-white/5 text-white hover:border-white/30"
                  )}
                >
                  {tab.label}
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs">{count}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <form
        role="search"
        aria-label="Filtrer les avis"
        className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-white/10 p-4 md:grid-cols-2 lg:grid-cols-6"
        onSubmit={(formEvent) => {
          formEvent.preventDefault()
          applyFilters(formEvent.currentTarget)
        }}
      >
        <div className="lg:col-span-2">
          <label htmlFor="reviews-q" className="text-muted-foreground mb-1 block text-sm">
            Rechercher
          </label>
          <div className="relative">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              id="reviews-q"
              name="q"
              type="search"
              value={search}
              onChange={(changeEvent) => setSearch(changeEvent.target.value)}
              placeholder="Texte, auteur ou lieu"
              maxLength={100}
              className="min-h-11 border-white/10 bg-white/5 pl-9 text-white"
            />
          </div>
        </div>
        {/* On a phone the other filters fold away, so the reviews stay on the first screen. */}
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg border border-white/10 bg-white/5 px-4 text-sm font-medium text-white hover:border-white/30 md:hidden"
          aria-expanded={moreFilters}
          aria-controls="reviews-more-filters"
          onClick={() => setMoreFilters((open) => !open)}
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          {moreFilters ? "Masquer les filtres" : "Plus de filtres"}
          {refinements > 0 && (
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-200">
              {refinements}
            </span>
          )}
        </button>
        <div id="reviews-more-filters" className={cn("contents", !moreFilters && "max-md:hidden")}>
          <div>
            <label htmlFor="reviews-decision" className="text-muted-foreground mb-1 block text-sm">
              Décidé par
            </label>
            <select
              id="reviews-decision"
              name="decision"
              defaultValue={query.decision ?? ""}
              className={FIELD_CLASS}
              onChange={(changeEvent) => changeEvent.currentTarget.form?.requestSubmit()}
            >
              <option value="" className="bg-background">
                Tous
              </option>
              <option value="ia" className="bg-background">
                L&apos;IA
              </option>
              <option value="equipe" className="bg-background">
                L&apos;équipe
              </option>
            </select>
          </div>
          {departments.length > 1 && (
            <div>
              <label
                htmlFor="reviews-department"
                className="text-muted-foreground mb-1 block text-sm"
              >
                Département
              </label>
              <select
                id="reviews-department"
                name="departement"
                defaultValue={query.departement ?? ""}
                className={FIELD_CLASS}
                onChange={(changeEvent) => changeEvent.currentTarget.form?.requestSubmit()}
              >
                <option value="" className="bg-background">
                  Tous
                </option>
                {departments.map((dept) => (
                  <option key={dept.code} value={dept.code} className="bg-background">
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="reviews-from" className="text-muted-foreground mb-1 block text-sm">
              Reçus du
            </label>
            <input
              id="reviews-from"
              name="du"
              type="date"
              defaultValue={query.du}
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="reviews-to" className="text-muted-foreground mb-1 block text-sm">
              au
            </label>
            <input
              id="reviews-to"
              name="au"
              type="date"
              defaultValue={query.au}
              className={FIELD_CLASS}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 md:col-span-2 lg:col-span-6">
          <Button type="submit" className="min-h-11">
            Filtrer
          </Button>
          {hasFilters && (
            <Link
              href={hrefFor({ statut: query.statut })}
              className="text-muted-foreground inline-flex min-h-11 items-center px-3 text-sm underline-offset-4 hover:text-white hover:underline"
            >
              Effacer les filtres
            </Link>
          )}
          {event && (
            <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-amber-500/40 px-3 text-sm text-amber-200">
              Lieu : {event.titleFr}
              <Link
                href={hrefFor({ ...query, evenement: undefined })}
                aria-label={`Retirer le filtre sur ${event.titleFr}`}
                className="inline-flex size-11 items-center justify-center rounded hover:bg-white/10 md:size-8"
              >
                <X className="size-4" aria-hidden="true" />
              </Link>
            </span>
          )}
        </div>
      </form>

      {reviews.length > 0 && (
        <div className="bg-background/95 sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 border-b border-white/10 py-2 backdrop-blur-none">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={(changeEvent) => setSelected(changeEvent.target.checked ? visibleIds : [])}
              className="size-4 accent-amber-500"
            />
            Tout sélectionner
          </label>
          <p aria-live="polite" className="text-muted-foreground text-sm">
            {selection.length
              ? plural(selection.length, "avis sélectionné", "avis sélectionnés")
              : ""}
          </p>
          {selection.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                className="min-h-11"
                disabled={busy}
                onClick={() => run(() => setReviewsStatus(selection, "APPROVED"))}
              >
                <Check className="mr-1 size-4" aria-hidden="true" />
                Publier
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="min-h-11"
                disabled={busy}
                onClick={() => run(() => setReviewsStatus(selection, "REJECTED"))}
              >
                <X className="mr-1 size-4" aria-hidden="true" />
                Refuser ou dépublier
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="min-h-11"
                disabled={busy}
                onClick={() => run(() => setReviewsStatus(selection, "PENDING"))}
              >
                <RotateCcw className="mr-1 size-4" aria-hidden="true" />
                Remettre en attente
              </Button>
              {aiDecided > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="min-h-11"
                  disabled={busy}
                  onClick={() => run(() => confirmAiDecisions(selection))}
                >
                  <CheckCheck className="mr-1 size-4" aria-hidden="true" />
                  Confirmer {plural(aiDecided, "décision de l'IA", "décisions de l'IA")}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {reviews.length === 0 ? (
        <div className="rounded-xl border border-white/10 p-12 text-center">
          <p className="text-muted-foreground">{EMPTY[status]}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {reviews.map((review) => {
            const label = `l'avis de ${review.authorName} sur ${review.event.titleFr}`
            const checked = selection.includes(review.id)
            // The primary button follows the AI: refuse first when it advises so.
            const refuseFirst = review.status === "PENDING" && review.aiVerdict === "reject"
            const publishButton = review.status !== "APPROVED" && (
              <Button
                key="publish"
                variant={refuseFirst ? "outline" : "default"}
                className="min-h-11"
                disabled={busy}
                onClick={() => run(() => setReviewsStatus([review.id], "APPROVED"))}
              >
                <Check className="mr-2 size-4" aria-hidden="true" />
                Publier<span className="sr-only"> {label}</span>
              </Button>
            )
            const refuseButton = review.status !== "REJECTED" && (
              <Button
                key="refuse"
                variant={refuseFirst ? "default" : "outline"}
                className="min-h-11"
                disabled={busy}
                onClick={() => run(() => setReviewsStatus([review.id], "REJECTED"))}
              >
                <X className="mr-2 size-4" aria-hidden="true" />
                {review.status === "APPROVED" ? "Dépublier" : "Refuser"}
                <span className="sr-only"> {label}</span>
              </Button>
            )
            return (
              <li key={review.id}>
                <article
                  aria-label={`Avis de ${review.authorName}`}
                  className={cn(
                    "space-y-3 rounded-xl border p-4",
                    checked ? "border-amber-500/60" : "border-white/10"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(changeEvent) => toggle(review.id, changeEvent.target.checked)}
                      aria-label={`Sélectionner ${label}`}
                      className="mt-1 size-5 shrink-0 accent-amber-500"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-start md:justify-between md:gap-4">
                      <div className="min-w-0">
                        <p className="font-medium break-words text-white">
                          {review.authorName}
                          <span className="text-muted-foreground font-normal">
                            {" "}
                            sur{" "}
                            <a
                              href={`/fr/evenement/${review.event.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-amber-300 underline-offset-4 hover:underline"
                            >
                              {review.event.titleFr}
                              <ExternalLink className="size-3" aria-hidden="true" />
                              <span className="sr-only"> (nouvel onglet)</span>
                            </a>
                          </span>
                        </p>
                        <p className="text-muted-foreground text-sm">
                          {dateFormat.format(new Date(review.createdAt))}
                          {review.locale !== "fr" ? ` · ${review.locale.toUpperCase()}` : null}
                          {" · "}
                          <Decision review={review} />
                        </p>
                      </div>
                      <p className="flex shrink-0 items-center gap-1 text-amber-400">
                        <span className="sr-only">Note : </span>
                        <span className="flex" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={cn("size-4", star <= review.rating && "fill-current")}
                            />
                          ))}
                        </span>
                        <span className="text-sm">{review.rating}/5</span>
                      </p>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed break-words whitespace-pre-line text-white/90">
                    {review.comment}
                  </p>

                  <AiAdvice review={review} aiConfigured={aiConfigured} isAdmin={isAdmin} />

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {refuseFirst ? [refuseButton, publishButton] : [publishButton, refuseButton]}
                    {review.status !== "PENDING" && review.decidedBy === "AI" && (
                      <Button
                        variant="ghost"
                        className="min-h-11"
                        disabled={busy}
                        onClick={() => run(() => confirmAiDecisions([review.id]))}
                      >
                        <UserCheck className="mr-2 size-4" aria-hidden="true" />
                        Confirmer la décision de l&apos;IA
                        <span className="sr-only"> sur {label}</span>
                      </Button>
                    )}
                    {review.status !== "PENDING" && (
                      <Button
                        variant="ghost"
                        className="min-h-11"
                        disabled={busy}
                        onClick={() => run(() => setReviewsStatus([review.id], "PENDING"))}
                      >
                        <RotateCcw className="mr-2 size-4" aria-hidden="true" />
                        Remettre en attente<span className="sr-only"> {label}</span>
                      </Button>
                    )}
                    {aiConfigured && review.status === "PENDING" && (
                      <Button
                        variant="ghost"
                        className="min-h-11"
                        disabled={busy}
                        onClick={() => run(() => requestReviewAdvice(review.id))}
                      >
                        <Sparkles className="mr-2 size-4" aria-hidden="true" />
                        {review.aiVerdict ? "Redemander l'avis de l'IA" : "Demander l'avis de l'IA"}
                        <span className="sr-only"> sur {label}</span>
                      </Button>
                    )}
                    {!query.evenement && (
                      <Link
                        href={hrefFor({ ...query, evenement: review.event.id })}
                        className="text-muted-foreground inline-flex min-h-11 items-center px-2 text-sm underline-offset-4 hover:text-white hover:underline"
                      >
                        Tous les avis de ce lieu
                      </Link>
                    )}
                    <AlertDialog>
                      <AlertDialogTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon"
                            className="ml-auto size-11 text-red-400 hover:text-red-300"
                            aria-label={`Supprimer ${label}`}
                            disabled={busy}
                          />
                        }
                      >
                        <Trash2 className="size-4" />
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Supprimer l&apos;avis</AlertDialogTitle>
                          <AlertDialogDescription>
                            L&apos;avis de {review.authorName} sera définitivement supprimé. Pour le
                            garder sans le publier, refusez-le plutôt.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuler</AlertDialogCancel>
                          <AlertDialogAction
                            variant="destructive"
                            onClick={() => run(() => deleteReview(review.id))}
                          >
                            Supprimer
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="mt-6">
          <AdminPagination
            currentPage={page}
            totalPages={totalPages}
            baseUrl="/admin/reviews"
            searchParams={Object.fromEntries(
              Object.entries(query).filter((entry): entry is [string, string] => !!entry[1])
            )}
          />
        </div>
      )}
    </div>
  )
}
