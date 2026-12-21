"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useLocale } from "next-intl"
import { toast } from "sonner"
import { CheckCircle2, ExternalLink, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { dismissQualityIssues } from "@/lib/actions/quality"
import { setReviewsStatus } from "@/lib/actions/reviews"
import { resolveTourinsoftChangesAction } from "@/lib/actions/tourinsoft-changes"
import {
  acceptConfidentProposalsAction,
  acceptProposalsAction,
  rejectProposalsAction,
} from "@/lib/actions/quality-agent"
import {
  attachFundraisingSuggestion,
  dismissFundraisingSuggestion,
} from "@/lib/actions/fundraising"
import type { TodoEvent, TodoView } from "@/lib/admin/todo-view"
import { ADMIN_LINK, ADMIN_LINK_QUIET } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

/** How long the "Annuler" toast leaves before the decision is sent. */
const UNDO_MS = 8000

type Result = { success: boolean; message: string }

type SectionKey = keyof TodoView["counts"]

type TodoBoardProps = {
  view: TodoView
  /** Query string of the department filter for the quality and review lists (`&departement=50`). */
  qualityQuery: string
  /** Same filter for the events list (`&department=MANCHE`). */
  eventsQuery: string
}

const SECTION_TITLES: Record<SectionKey, string> = {
  errors: "Erreurs visibles sur le site",
  reviews: "Avis visiteurs à modérer",
  changes: "Modifications Tourinsoft à arbitrer",
  proposals: "Propositions de l'assistant à valider",
  fundraising: "Collectes à associer",
  drafts: "Fiches à relire avant publication",
}

/** Lower-case names for the "À jour" line. */
const SECTION_NAMES: Record<SectionKey, string> = {
  errors: "erreurs",
  reviews: "avis",
  changes: "modifications Tourinsoft",
  proposals: "propositions",
  fundraising: "collectes",
  drafts: "fiches à relire",
}

const ITEM = "space-y-2 py-3 first:pt-0 last:pb-0"
const ACTIONS = "flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap"
// Row buttons stay neutral: twenty amber buttons in a column would hide what matters.
const MAIN = { variant: "outline", className: "min-h-11 border-white/15 bg-white/5" } as const
const OTHER = { variant: "ghost", className: "min-h-11" } as const

/** On phones a section shows its first three items; "Tout voir" leads to the rest. */
const mobileLimit = (index: number) => (index >= 3 ? "hidden md:block" : undefined)

const plural = (count: number, one: string, many: string) => (count > 1 ? many : one)

const EventLine = ({ event, anchor = "" }: { event: TodoEvent; anchor?: string }) => {
  const locale = useLocale()
  return (
    <p className="text-sm">
      <Link
        href={`/${locale}/admin/events/${event.id}/edit${anchor}`}
        className={cn(ADMIN_LINK, "font-medium")}
      >
        {event.title}
      </Link>
      <span className="text-muted-foreground"> · {event.place}</span>
    </p>
  )
}

type SectionProps = {
  id: SectionKey
  count: number
  intro: string
  seeAll?: string
  failed: boolean
  wide?: boolean
  children: React.ReactNode
  footer?: React.ReactNode
}

const Section = ({ id, count, intro, seeAll, failed, wide, children, footer }: SectionProps) => (
  <section
    aria-labelledby={`todo-${id}`}
    data-testid={`todo-${id}`}
    className={cn(
      "rounded-xl border border-white/10 bg-white/5 p-4 md:p-6",
      wide && "lg:col-span-2"
    )}
  >
    <h2
      id={`todo-${id}`}
      tabIndex={-1}
      className="text-foreground font-display flex items-baseline justify-between gap-3 text-lg font-medium focus:outline-none"
    >
      <span>{SECTION_TITLES[id]}</span>
      <span className="text-muted-foreground font-mono text-base" data-testid="todo-count">
        <span className="sr-only">, </span>
        {count}
      </span>
    </h2>
    <p className="text-muted-foreground mt-1 mb-4 text-sm">{intro}</p>
    {failed ? (
      <p role="alert" className="text-sm text-red-300">
        Impossible de charger cette section. Rechargez la page pour réessayer.
      </p>
    ) : (
      <ul className="divide-y divide-white/10">{children}</ul>
    )}
    {footer}
    {seeAll ? (
      <p className="mt-4 text-right text-sm">
        <Link href={seeAll} className={ADMIN_LINK_QUIET}>
          <span>
            Tout voir ({count})
            <span className="sr-only"> : {SECTION_TITLES[id].toLowerCase()}</span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      </p>
    ) : null}
  </section>
)

/**
 * The "À traiter" board: one section per queue, ordered by public impact. A decision
 * hides its item at once and is sent after the 8 s "Annuler" toast (audit, section 3).
 */
export const TodoBoard = ({ view, qualityQuery, eventsQuery }: TodoBoardProps) => {
  const locale = useLocale()
  const router = useRouter()
  const base = `/${locale}/admin`
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [announce, setAnnounce] = useState("")
  const [bulkPending, startBulk] = useTransition()
  const pending = useRef(new Map<string, { timer: number; commit: () => void }>())

  const setVisible = (key: string, visible: boolean) =>
    setHidden((current) => {
      const next = new Set(current)
      if (visible) next.delete(key)
      else next.add(key)
      return next
    })

  // Decisions still waiting on their toast are sent when the page is left.
  const flush = useCallback(() => {
    for (const { timer, commit } of pending.current.values()) {
      window.clearTimeout(timer)
      commit()
    }
  }, [])

  useEffect(() => {
    window.addEventListener("pagehide", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      flush()
    }
  }, [flush])

  /** Moves focus to the next item still shown, or to the section title. */
  const focusAfter = (element: HTMLElement | null, section: SectionKey) => {
    const item = element?.closest("li")
    const siblings = item ? [item.nextElementSibling, item.previousElementSibling] : []
    const target = siblings.find(
      (sibling): sibling is HTMLElement =>
        sibling instanceof HTMLElement && sibling.offsetParent !== null
    )
    window.requestAnimationFrame(() => {
      const control = target?.querySelector<HTMLElement>("a, button")
      ;(control ?? document.getElementById(`todo-${section}`))?.focus()
    })
  }

  const decide = (
    section: SectionKey,
    id: string,
    done: string,
    run: () => Promise<Result>,
    trigger: HTMLElement | null
  ) => {
    const key = `${section}:${id}`
    if (pending.current.has(key)) return
    focusAfter(trigger, section)
    setVisible(key, false)
    setAnnounce(`${done} Annulation possible pendant 8 secondes.`)

    const commit = () => {
      pending.current.delete(key)
      void run()
        .then((result) => {
          if (!result.success) {
            setVisible(key, true)
            toast.error(result.message)
            return
          }
          router.refresh()
        })
        .catch(() => {
          setVisible(key, true)
          toast.error("La décision n'a pas pu être enregistrée. Réessayez.")
        })
    }
    const timer = window.setTimeout(commit, UNDO_MS)
    pending.current.set(key, { timer, commit })

    toast(done, {
      duration: UNDO_MS,
      action: {
        label: "Annuler",
        onClick: () => {
          const entry = pending.current.get(key)
          if (!entry) return
          window.clearTimeout(entry.timer)
          pending.current.delete(key)
          setVisible(key, true)
          setAnnounce("Décision annulée.")
        },
      },
    })
  }

  const shown = <T extends { id: string }>(section: SectionKey, items: T[] | null) =>
    (items ?? []).filter((item) => !hidden.has(`${section}:${item.id}`))

  // Decided items leave the count at once; after a refresh the server has already removed them,
  // so only those still in the list are taken away.
  const count = (section: SectionKey) => {
    const items = view[section] ?? []
    const decided = items.filter((item) => hidden.has(`${section}:${item.id}`)).length
    return Math.max(0, view.counts[section] - decided)
  }

  const errors = shown("errors", view.errors)
  const reviews = shown("reviews", view.reviews)
  const changes = shown("changes", view.changes)
  const proposals = shown("proposals", view.proposals)
  const fundraising = shown("fundraising", view.fundraising)
  const drafts = shown("drafts", view.drafts)

  const confident = view.confidentProposalIds.filter((id) => !hidden.has(`proposals:${id}`))

  const followConfident = () =>
    startBulk(async () => {
      const result = await acceptConfidentProposalsAction(confident)
      if (result.success) {
        toast.success(result.message)
        setAnnounce(result.message)
        router.refresh()
      } else {
        toast.error(result.message)
      }
    })

  const sections = Object.keys(SECTION_TITLES) as SectionKey[]
  // A section that failed to load stays shown with its message.
  const isOpen = (section: SectionKey) => count(section) > 0 || view[section] === null
  const upToDate = sections.filter((section) => !isOpen(section))
  const nothingLeft = upToDate.length === sections.length

  return (
    <div className="space-y-6">
      <p aria-live="polite" role="status" className="sr-only">
        {announce}
      </p>

      {nothingLeft ? (
        <div className="rounded-xl border border-dashed border-white/15 p-8 text-center">
          <CheckCircle2 className="mx-auto size-8 text-emerald-400" aria-hidden="true" />
          <p className="text-foreground font-display mt-3 text-lg font-medium">
            Rien à traiter pour le moment.
          </p>
          <p className="mt-4 flex flex-col items-center justify-center gap-2 text-sm sm:flex-row sm:gap-6">
            <Link href={`${base}/events/new`} className={ADMIN_LINK_QUIET}>
              Créer un événement
            </Link>
            <Link href={`${base}/stats`} className={ADMIN_LINK_QUIET}>
              Voir les statistiques
            </Link>
          </p>
        </div>
      ) : null}

      <div className={cn("grid gap-6 lg:grid-cols-2", nothingLeft && "hidden")}>
        {isOpen("errors") ? (
          <Section
            id="errors"
            wide
            count={count("errors")}
            failed={view.errors === null}
            intro="Ces fiches publiées ont un défaut que les visiteurs voient."
            seeAll={`${base}/qualite?gravite=erreur&publication=publie${qualityQuery}`}
          >
            {errors.map((issue, index) => (
              <li key={issue.id} className={cn(ITEM, mobileLimit(index))}>
                <EventLine event={issue.event} />
                <p className="text-muted-foreground text-sm">{issue.message}</p>
                <div className={ACTIONS}>
                  <Button asChild {...MAIN}>
                    <Link href={`${base}/events/${issue.event.id}/edit#qualite`}>
                      Corriger<span className="sr-only"> « {issue.event.title} »</span>
                    </Link>
                  </Button>
                  <Button
                    {...OTHER}
                    onClick={(event) =>
                      decide(
                        "errors",
                        issue.id,
                        "Erreur marquée comme n'étant pas un problème.",
                        () => dismissQualityIssues([issue.id]),
                        event.currentTarget
                      )
                    }
                  >
                    Pas un problème<span className="sr-only"> : {issue.event.title}</span>
                  </Button>
                </div>
              </li>
            ))}
          </Section>
        ) : null}

        {isOpen("reviews") ? (
          <Section
            id="reviews"
            count={count("reviews")}
            failed={view.reviews === null}
            intro="Les avis dont l'IA n'a pas pu décider seule. Le bouton principal suit sa recommandation."
            seeAll={`${base}/reviews?${qualityQuery.slice(1)}`}
          >
            {reviews.map((review, index) => {
              const publish = (trigger: HTMLElement) =>
                decide(
                  "reviews",
                  review.id,
                  `Avis de ${review.author} publié.`,
                  () => setReviewsStatus([review.id], "APPROVED"),
                  trigger
                )
              const refuse = (trigger: HTMLElement) =>
                decide(
                  "reviews",
                  review.id,
                  `Avis de ${review.author} refusé.`,
                  () => setReviewsStatus([review.id], "REJECTED"),
                  trigger
                )
              const refuseFirst = review.verdict === "reject"
              const buttons = [
                { label: "Publier", run: publish, primary: !refuseFirst },
                { label: "Refuser", run: refuse, primary: refuseFirst },
              ].sort((a, b) => Number(b.primary) - Number(a.primary))
              return (
                <li key={review.id} className={cn(ITEM, mobileLimit(index))}>
                  <p className="text-foreground text-sm font-medium">
                    {review.author}{" "}
                    <span className="text-amber-500" aria-hidden="true">
                      {"★".repeat(review.rating)}
                      {"☆".repeat(Math.max(0, 5 - review.rating))}
                    </span>
                    <span className="sr-only">, {review.rating} sur 5</span>
                  </p>
                  <EventLine event={review.event} />
                  {review.excerpt ? (
                    <p className="text-muted-foreground line-clamp-2 text-sm">
                      « {review.excerpt} »
                    </p>
                  ) : null}
                  {review.verdict ? (
                    <p className="text-muted-foreground text-sm">
                      Recommandation de l&apos;IA :{" "}
                      {review.verdict === "approve"
                        ? "publier"
                        : review.verdict === "reject"
                          ? "refuser"
                          : "à relire"}
                      {review.reason ? ` — ${review.reason}` : null}
                    </p>
                  ) : null}
                  <div className={ACTIONS}>
                    {buttons.map((button) => (
                      <Button
                        key={button.label}
                        {...(button.primary ? MAIN : OTHER)}
                        onClick={(event) => button.run(event.currentTarget)}
                      >
                        {button.label}
                        <span className="sr-only"> l&apos;avis de {review.author}</span>
                      </Button>
                    ))}
                  </div>
                </li>
              )
            })}
          </Section>
        ) : null}

        {isOpen("changes") ? (
          <Section
            id="changes"
            count={count("changes")}
            failed={view.changes === null}
            intro="Tourinsoft a changé un champ que vous aviez modifié : choisissez la version à garder."
            seeAll={`${base}/qualite?vue=tourinsoft${qualityQuery}`}
          >
            {changes.map((change, index) => (
              <li key={change.id} className={cn(ITEM, mobileLimit(index))}>
                <EventLine event={change.event} anchor="#modifications-tourinsoft" />
                <p className="text-foreground text-sm font-medium">{change.field}</p>
                <dl className="text-sm">
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground shrink-0">En ligne :</dt>
                    <dd className="text-muted-foreground min-w-0 break-words">{change.current}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground shrink-0">Tourinsoft :</dt>
                    <dd className="text-muted-foreground min-w-0 break-words">{change.upstream}</dd>
                  </div>
                </dl>
                <div className={ACTIONS}>
                  <Button
                    {...MAIN}
                    onClick={(event) =>
                      decide(
                        "changes",
                        change.id,
                        "Version Tourinsoft prise.",
                        () => resolveTourinsoftChangesAction([change.id], "accept"),
                        event.currentTarget
                      )
                    }
                  >
                    Prendre la version Tourinsoft
                    <span className="sr-only">
                      {" "}
                      : {change.field}, {change.event.title}
                    </span>
                  </Button>
                  <Button
                    {...OTHER}
                    onClick={(event) =>
                      decide(
                        "changes",
                        change.id,
                        "Version en ligne gardée.",
                        () => resolveTourinsoftChangesAction([change.id], "keep"),
                        event.currentTarget
                      )
                    }
                  >
                    Garder la version en ligne
                    <span className="sr-only">
                      {" "}
                      : {change.field}, {change.event.title}
                    </span>
                  </Button>
                </div>
              </li>
            ))}
          </Section>
        ) : null}

        {isOpen("proposals") ? (
          <Section
            id="proposals"
            count={count("proposals")}
            failed={view.proposals === null}
            intro="Des valeurs trouvées par l'assistant pour compléter les fiches, avec leur source."
            seeAll={`${base}/qualite?vue=propositions${qualityQuery}`}
            footer={
              confident.length > 0 ? (
                <AlertDialog>
                  <AlertDialogTrigger
                    render={
                      <Button
                        variant="outline"
                        className={cn(MAIN.className, "mt-4 w-full sm:w-auto")}
                      />
                    }
                    disabled={bulkPending}
                  >
                    {bulkPending ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : null}
                    Valider les {confident.length}{" "}
                    {plural(confident.length, "proposition", "propositions")} à confiance élevée
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Valider les propositions sûres</AlertDialogTitle>
                      <AlertDialogDescription>
                        {confident.length}{" "}
                        {plural(confident.length, "valeur sera écrite", "valeurs seront écrites")}{" "}
                        sur les fiches, comme si vous les validiez une à une. Les propositions à
                        confiance moyenne ou faible restent à relire.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                      <AlertDialogAction onClick={followConfident}>Valider</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : null
            }
          >
            {proposals.map((proposal, index) => (
              <li key={proposal.id} className={cn(ITEM, mobileLimit(index))}>
                <EventLine event={proposal.event} anchor="#propositions" />
                <p className="text-sm">
                  <span className="text-muted-foreground">{proposal.field} → </span>
                  <span className="text-foreground font-medium break-words">
                    « {proposal.value} »
                  </span>
                </p>
                <p className="text-muted-foreground text-sm">
                  {proposal.source && /^https?:\/\//.test(proposal.source) ? (
                    <a
                      href={proposal.source}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(ADMIN_LINK, "inline-flex items-center gap-1")}
                    >
                      Source
                      <ExternalLink className="size-3" aria-hidden="true" />
                      <span className="sr-only"> (nouvel onglet)</span>
                    </a>
                  ) : (
                    <span>Source : {proposal.source ?? "non précisée"}</span>
                  )}{" "}
                  · confiance{" "}
                  <span className={proposal.high ? "text-emerald-300" : undefined}>
                    {proposal.confidence}
                  </span>
                </p>
                <div className={ACTIONS}>
                  <Button
                    {...MAIN}
                    onClick={(event) =>
                      decide(
                        "proposals",
                        proposal.id,
                        "Proposition validée.",
                        () => acceptProposalsAction([proposal.id]),
                        event.currentTarget
                      )
                    }
                  >
                    Valider
                    <span className="sr-only">
                      {" "}
                      : {proposal.field}, {proposal.event.title}
                    </span>
                  </Button>
                  <Button
                    {...OTHER}
                    onClick={(event) =>
                      decide(
                        "proposals",
                        proposal.id,
                        "Proposition rejetée.",
                        () => rejectProposalsAction([proposal.id]),
                        event.currentTarget
                      )
                    }
                  >
                    Rejeter
                    <span className="sr-only">
                      {" "}
                      : {proposal.field}, {proposal.event.title}
                    </span>
                  </Button>
                </div>
              </li>
            ))}
          </Section>
        ) : null}

        {isOpen("fundraising") ? (
          <Section
            id="fundraising"
            count={count("fundraising")}
            failed={view.fundraising === null}
            intro="Des collectes de la Fondation du patrimoine proches d'un site, à afficher sur sa fiche."
          >
            {fundraising.map((suggestion, index) => (
              <li key={suggestion.id} className={cn(ITEM, mobileLimit(index))}>
                <EventLine event={suggestion.event} anchor="#fundraising-suggestions-title" />
                <p className="text-foreground text-sm font-medium">
                  {suggestion.url ? (
                    <a
                      href={suggestion.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={ADMIN_LINK}
                    >
                      {suggestion.title}
                      <span className="sr-only"> (nouvel onglet)</span>
                    </a>
                  ) : (
                    suggestion.title
                  )}
                </p>
                <p className="text-muted-foreground text-sm">
                  {[
                    suggestion.city,
                    suggestion.distanceKm !== null
                      ? `${suggestion.distanceKm.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`
                      : null,
                    suggestion.collectedPercent !== null
                      ? `${Math.round(suggestion.collectedPercent)} % collectés`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className={ACTIONS}>
                  <Button
                    {...MAIN}
                    onClick={(event) =>
                      decide(
                        "fundraising",
                        suggestion.id,
                        "Collecte associée à la fiche.",
                        () => attachFundraisingSuggestion(suggestion.id),
                        event.currentTarget
                      )
                    }
                  >
                    Associer
                    <span className="sr-only">
                      {" "}
                      « {suggestion.title} » à {suggestion.event.title}
                    </span>
                  </Button>
                  <Button
                    {...OTHER}
                    onClick={(event) =>
                      decide(
                        "fundraising",
                        suggestion.id,
                        "Collecte ignorée.",
                        () => dismissFundraisingSuggestion(suggestion.id),
                        event.currentTarget
                      )
                    }
                  >
                    Ignorer
                    <span className="sr-only">
                      {" "}
                      « {suggestion.title} » pour {suggestion.event.title}
                    </span>
                  </Button>
                </div>
              </li>
            ))}
          </Section>
        ) : null}

        {isOpen("drafts") ? (
          <Section
            id="drafts"
            count={count("drafts")}
            failed={view.drafts === null}
            intro="Des fiches jamais publiées : relisez-les, puis publiez-les depuis la fiche."
            seeAll={`${base}/events?status=draft${eventsQuery}`}
          >
            {drafts.map((draft, index) => (
              <li
                key={draft.id}
                className={cn(
                  ITEM,
                  "sm:flex sm:items-center sm:justify-between sm:gap-4",
                  mobileLimit(index) === undefined ? undefined : "hidden md:flex"
                )}
              >
                <div className="min-w-0">
                  <p className="text-foreground text-sm font-medium break-words">
                    {draft.event.title}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {draft.event.place} · {draft.origin} ·{" "}
                    {new Intl.DateTimeFormat("fr-FR", {
                      dateStyle: "medium",
                      timeZone: "Europe/Paris",
                    }).format(new Date(draft.createdAt))}
                  </p>
                </div>
                <Button
                  asChild
                  variant="outline"
                  className={cn(MAIN.className, "mt-2 w-full sm:mt-0 sm:w-auto")}
                >
                  <Link href={`${base}/events/${draft.id}/edit`}>
                    Relire<span className="sr-only"> « {draft.event.title} »</span>
                  </Link>
                </Button>
              </li>
            ))}
          </Section>
        ) : null}
      </div>

      {view.warnings && view.warnings.length > 0 ? (
        <details
          className="rounded-xl border border-white/10 bg-white/5"
          data-testid="todo-warnings"
        >
          <summary className="text-foreground font-display flex min-h-11 cursor-pointer items-center px-4 py-3 font-medium md:px-6">
            À compléter avant le festival (
            {view.warnings.reduce((sum, warning) => sum + warning.count, 0)}{" "}
            {plural(
              view.warnings.reduce((sum, warning) => sum + warning.count, 0),
              "point",
              "points"
            )}
            )
          </summary>
          <ul className="divide-y divide-white/10 border-t border-white/10">
            {view.warnings.map((warning) => (
              <li key={warning.code}>
                <Link
                  href={`${base}/qualite?gravite=a-verifier&regle=${warning.code}${qualityQuery}`}
                  className="hover:text-foreground text-muted-foreground flex min-h-11 items-center justify-between gap-3 px-4 py-2 text-sm focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none focus-visible:ring-inset md:px-6"
                >
                  {warning.label}
                  <span className="text-muted-foreground shrink-0">
                    {warning.count} {plural(warning.count, "fiche", "fiches")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {upToDate.length > 0 && !nothingLeft ? (
        <p
          className="text-muted-foreground flex items-start gap-2 text-sm"
          data-testid="todo-up-to-date"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />À
          jour : {upToDate.map((section) => SECTION_NAMES[section]).join(", ")}.
        </p>
      ) : null}
    </div>
  )
}
