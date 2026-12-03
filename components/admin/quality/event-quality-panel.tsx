"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CheckCircle2, ChevronDown, ListChecks, RotateCcw, Wand2 } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { Button } from "@/components/ui/button"
import { DismissDialog } from "@/components/admin/quality/dismiss-dialog"
import { SeverityBadge } from "@/components/admin/quality/severity-badge"
import {
  dismissQualityIssues,
  restoreQualityIssues,
  type EventQualityIssue,
} from "@/lib/actions/quality"
import {
  focusQualityTarget,
  formatSuggestion,
  isQualityField,
  isSuggestionField,
  QUALITY_FIELDS,
  type SuggestionField,
} from "@/lib/quality/fields"

type EventQualityPanelProps = {
  issues: EventQualityIssue[]
  /** Puts a suggestion in the form; the editor still saves it. */
  onApply: (field: SuggestionField, value: string) => void
  /** Puts the AI's spelling correction in the form; false when the texts changed since. */
  onApplySpelling: () => boolean
  /** Shows the French tab, where every checked text field lives. */
  onRevealFields: () => void
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeZone: "Europe/Paris",
})

const isSpelling = (issue: EventQualityIssue) => issue.code === "TEXT_SPELLING"

const fieldOf = (issue: EventQualityIssue) =>
  isQualityField(issue.field) ? QUALITY_FIELDS[issue.field] : null

/** Issues of one event on its edit page: fix in the form or dismiss. */
export const EventQualityPanel = ({
  issues,
  onApply,
  onApplySpelling,
  onRevealFields,
}: EventQualityPanelProps) => {
  const router = useRouter()
  const [applied, setApplied] = useState<Set<string>>(new Set())
  const [dismissing, setDismissing] = useState<EventQualityIssue | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const open = issues.filter((issue) => !issue.dismissedAt)
  const dismissed = issues.filter((issue) => issue.dismissedAt)

  const focusField = (issue: EventQualityIssue) => {
    const field = fieldOf(issue)
    if (!field) return
    onRevealFields()
    // Leave the French tab a frame to render before focusing.
    requestAnimationFrame(() => focusQualityTarget(field.targetId))
  }

  // Links from /admin/qualite carry the field to fix as the URL hash.
  useEffect(() => {
    const targetId = window.location.hash.slice(1)
    if (Object.values(QUALITY_FIELDS).some((field) => field.targetId === targetId)) {
      requestAnimationFrame(() => focusQualityTarget(targetId))
    }
  }, [])

  const apply = (issue: EventQualityIssue) => {
    if (isSpelling(issue)) {
      if (!onApplySpelling()) return
    } else {
      if (!issue.suggestion || !isSuggestionField(issue.field)) return
      onApply(issue.field, issue.suggestion)
    }
    setApplied((ids) => new Set(ids).add(issue.id))
    focusField(issue)
  }

  const dismiss = async (note: string) => {
    if (!dismissing) return false
    const result = await dismissQualityIssues([dismissing.id], note)
    if (!result.success) {
      toast.error(result.message)
      return false
    }
    toast.success(result.message)
    router.refresh()
    return true
  }

  const restore = async (issue: EventQualityIssue) => {
    setBusyId(issue.id)
    const result = await restoreQualityIssues([issue.id])
    setBusyId(null)
    if (result.success) {
      toast.success(result.message)
      router.refresh()
    } else {
      toast.error(result.message)
    }
  }

  return (
    <section
      id="qualite"
      aria-labelledby="quality-heading"
      className="space-y-4 rounded-xl border border-white/10 bg-white/5 p-4 md:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="quality-heading" className="font-serif text-lg font-semibold text-white">
            Qualité de la fiche
          </h2>
          <p className="text-muted-foreground text-sm">
            {open.length
              ? `${open.length} point${open.length > 1 ? "s" : ""} à vérifier. Les corrections proposées ne sont appliquées qu'à l'enregistrement.`
              : "Aucun problème détecté sur cette fiche."}
          </p>
        </div>
        <Link
          href="/admin/qualite"
          className="inline-flex min-h-11 items-center gap-2 text-sm text-amber-300 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"
        >
          <ListChecks className="size-4" aria-hidden="true" />
          Toutes les fiches
        </Link>
      </div>

      {open.length === 0 && (
        <p className="flex items-center gap-2 text-sm text-emerald-300">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          Rien à corriger.
        </p>
      )}

      {open.length > 0 && (
        <ul className="space-y-3">
          {open.map((issue) => {
            const field = fieldOf(issue)
            const canApply =
              Boolean(issue.suggestion) && (isSpelling(issue) || isSuggestionField(issue.field))
            const isApplied = applied.has(issue.id)
            return (
              <li
                key={issue.id}
                className="space-y-2 rounded-lg border border-white/10 bg-white/[0.03] p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={issue.severity} />
                  {field && <span className="text-muted-foreground text-xs">{field.labelFr}</span>}
                </div>
                <p className="text-sm text-white">{issue.messageFr}</p>
                {issue.suggestion && isSpelling(issue) && (
                  <p className="text-muted-foreground text-sm">
                    Corrections : <span className="text-white">{issue.suggestion}</span>
                  </p>
                )}
                {issue.suggestion && !isSpelling(issue) && (
                  <p className="text-muted-foreground text-sm">
                    Proposition :{" "}
                    <span className="text-white">
                      « {formatSuggestion(issue.field, issue.suggestion)} »
                    </span>
                  </p>
                )}
                {isApplied && (
                  <p role="status" className="text-sm text-emerald-300">
                    Correction reportée dans le formulaire : enregistrez la fiche pour la valider.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {canApply ? (
                    <Button
                      type="button"
                      size="sm"
                      className="min-h-11"
                      disabled={isApplied}
                      onClick={() => apply(issue)}
                    >
                      <Wand2 className="mr-2 size-4" aria-hidden="true" />
                      Corriger
                      <span className="sr-only"> : {issue.messageFr}</span>
                    </Button>
                  ) : (
                    field && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-h-11"
                        onClick={() => focusField(issue)}
                      >
                        Corriger le champ {field.labelFr.toLowerCase()}
                      </Button>
                    )
                  )}
                  {issue.relatedEventId && (
                    <Link
                      href={`/admin/events/${issue.relatedEventId}/edit`}
                      className="inline-flex min-h-11 items-center rounded-lg border border-white/10 px-3 text-sm text-white hover:border-white/30 focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"
                    >
                      Voir l&apos;autre fiche
                    </Link>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="min-h-11"
                    onClick={() => setDismissing(issue)}
                  >
                    Ce n&apos;est pas un problème
                    <span className="sr-only"> : {issue.messageFr}</span>
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {dismissed.length > 0 && (
        <details className="group rounded-lg border border-white/10">
          <summary className="text-muted-foreground flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm hover:text-white focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none">
            <ChevronDown
              className="size-4 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
            {dismissed.length} signalement{dismissed.length > 1 ? "s" : ""} ignoré
            {dismissed.length > 1 ? "s" : ""}
          </summary>
          <ul className="space-y-2 px-3 pb-3">
            {dismissed.map((issue) => (
              <li
                key={issue.id}
                className="flex flex-col gap-2 border-t border-white/10 pt-2 md:flex-row md:items-center md:justify-between"
              >
                <div className="text-sm">
                  <p className="text-white/80">{issue.messageFr}</p>
                  <p className="text-muted-foreground text-xs">
                    Ignoré
                    {issue.dismissedByName ? ` par ${issue.dismissedByName}` : ""}
                    {issue.dismissedAt
                      ? ` le ${dateFormat.format(new Date(issue.dismissedAt))}`
                      : ""}
                    {issue.dismissNote ? ` — ${issue.dismissNote}` : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="min-h-11 shrink-0"
                  disabled={busyId === issue.id}
                  onClick={() => restore(issue)}
                >
                  <RotateCcw className="mr-2 size-4" aria-hidden="true" />
                  Rétablir
                  <span className="sr-only"> : {issue.messageFr}</span>
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <DismissDialog
        open={dismissing !== null}
        onOpenChange={(isOpen) => !isOpen && setDismissing(null)}
        count={1}
        onConfirm={dismiss}
      />
    </section>
  )
}
