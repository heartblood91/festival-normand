"use client"

import { useState } from "react"
import { toast } from "sonner"
import { RefreshCw, RotateCcw, Sparkles, Wand2 } from "lucide-react"
import { Link, useRouter } from "@/lib/i18n/routing"
import { Button } from "@/components/ui/button"
import { BulkPricing } from "@/components/admin/events/bulk-pricing"
import {
  DepartmentSelect,
  FilterSelect,
  type DepartmentOption,
} from "@/components/admin/quality/filter-select"
import { DismissDialog } from "@/components/admin/quality/dismiss-dialog"
import { SeverityBadge } from "@/components/admin/quality/severity-badge"
import {
  applyQualitySuggestions,
  applyQualitySuggestionsMatching,
  dismissQualityIssues,
  generateMissingAlts,
  rescanQuality,
  restoreQualityIssues,
  type QualityActionResult,
  type QualityFilters,
  type QualityOverview,
  type QualityOverviewIssue,
} from "@/lib/actions/quality"
import { setEventsPricingType } from "@/lib/actions/events"
import { departmentByEnum } from "@/lib/festival/departments"
import {
  formatSuggestion,
  isQualityField,
  isSuggestionField,
  QUALITY_FIELDS,
  SEVERITIES,
  SEVERITY_LABELS,
} from "@/lib/quality/fields"
import type { QualitySeverityValue } from "@/lib/quality/types"
import {
  ADMIN_CHIP,
  ADMIN_CHIP_SELECTED,
  ADMIN_H1,
  ADMIN_LINK,
  ADMIN_LINK_QUIET,
  ADMIN_TAG,
} from "@/lib/ui/classes"
import { AdminPagination } from "@/components/admin/shared/admin-pagination"
import { SelectionBar } from "@/components/admin/shared/selection-bar"
import { cn } from "@/lib/utils"

type QualityQuery = {
  gravite?: string
  regle?: string
  departement?: string
  etat?: string
  publication?: string
}

type MissingAltSummary = {
  events: number
  gallery: number
  news: number
  aiEnabled: boolean
  running: boolean
  national: boolean
}

type AdminQualityPageProps = {
  overview: QualityOverview
  missingAlts: MissingAltSummary
  rules: { code: string; labelFr: string; severity: QualitySeverityValue }[]
  query: QualityQuery
  /** The open-issue filters of one rule, for "fix them all"; null without a rule filter. */
  matching: Omit<QualityFilters, "page" | "state"> | null
  tabs: React.ReactNode
  /** Departments this editor can filter on. */
  departments: DepartmentOption[]
}

const SEVERITY_SLUGS: Record<QualitySeverityValue, string> = {
  ERROR: "erreur",
  WARNING: "a-verifier",
  INFO: "conseil",
}

const STATE_OPTIONS = [
  { value: "", label: "À traiter" },
  { value: "ignores", label: "Ignorés" },
  { value: "tous", label: "Tous" },
]

const PUBLISHED_OPTIONS = [
  { value: "", label: "Toutes les fiches" },
  { value: "publie", label: "Publiées" },
  { value: "brouillon", label: "Non publiées" },
]

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Paris",
})

const hrefFor = (query: QualityQuery & { page?: number }) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "" && !(key === "page" && value === 1)) {
      params.set(key, String(value))
    }
  }
  const search = params.toString()
  return search ? `/admin/qualite?${search}` : "/admin/qualite"
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`

const missingAltScope = ({ events, gallery, news }: MissingAltSummary) =>
  [
    events ? plural(events, "fiche") : "",
    gallery ? `${plural(gallery, "photo")} de galerie` : "",
    news ? plural(news, "actualité") : "",
  ]
    .filter(Boolean)
    .join(", ")

const editHref = (issue: QualityOverviewIssue) => {
  const target = isQualityField(issue.field) ? `#${QUALITY_FIELDS[issue.field].targetId}` : ""
  return `/admin/events/${issue.event.id}/edit${target}`
}

const canApply = (issue: QualityOverviewIssue) =>
  !issue.dismissedAt &&
  Boolean(issue.suggestion) &&
  (issue.code === "TEXT_SPELLING" || (isSuggestionField(issue.field) && issue.field !== "titleFr"))

/** Every detected issue across events, with filters and bulk actions. */
export const AdminQualityPage = ({
  overview,
  missingAlts,
  rules,
  query,
  matching,
  tabs,
  departments,
}: AdminQualityPageProps) => {
  const router = useRouter()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [describing, setDescribing] = useState(missingAlts.running)
  const [dismissIds, setDismissIds] = useState<string[]>([])
  const { issues, total, page, totalPages, eventCount, severityTotals, codeTotals } = overview
  const ruleLabels = new Map(rules.map((rule) => [rule.code, rule.labelFr]))
  const allSeverities = SEVERITIES.reduce((sum, severity) => sum + severityTotals[severity], 0)

  const pageIds = issues.map((issue) => issue.id)
  const chosen = issues.filter((issue) => selected.has(issue.id))
  const allChosen = pageIds.length > 0 && chosen.length === pageIds.length
  const openChosen = chosen.filter((issue) => !issue.dismissedAt)
  const dismissedChosen = chosen.filter((issue) => issue.dismissedAt)
  const fixableChosen = chosen.filter(canApply)
  // One rule spread over several pages: its fixes can be applied in one go.
  const fixAllCount = matching && totalPages > 1 && issues.some(canApply) ? total : 0
  const [confirmFixAll, setConfirmFixAll] = useState(false)
  const pricingEventIds = [
    ...new Set(
      openChosen.filter((issue) => issue.field === "pricingType").map((issue) => issue.event.id)
    ),
  ]

  const toggle = (id: string) =>
    setSelected((ids) => {
      const next = new Set(ids)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const done = (result: QualityActionResult) => {
    if (!result.success) {
      toast.error(result.message)
      return false
    }
    toast.success(result.message)
    setSelected(new Set())
    router.refresh()
    return true
  }

  const run = async (action: () => Promise<QualityActionResult>) => {
    setBusy(true)
    try {
      return done(await action())
    } finally {
      setBusy(false)
    }
  }

  const rescan = async () => {
    setScanning(true)
    try {
      done(await rescanQuality())
    } finally {
      setScanning(false)
    }
  }

  const missingAltCount = missingAlts.events + missingAlts.gallery + missingAlts.news

  const describeMissing = async () => {
    setDescribing(true)
    const result = await generateMissingAlts()
    // The batch keeps running after the response: the button stays locked.
    if (!done(result)) setDescribing(false)
  }

  const filter = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const value = (name: string) => (data.get(name) as string | null) || undefined
    router.push(
      hrefFor({
        gravite: query.gravite,
        regle: value("regle"),
        departement: value("departement"),
        etat: value("etat"),
        publication: value("publication"),
      })
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className={ADMIN_H1}>Fiches à corriger</h1>
          <p className="text-muted-foreground mt-1 text-sm" aria-live="polite">
            {plural(total, "signalement")} sur {plural(eventCount, "fiche")}
            {overview.lastScanAt
              ? ` · dernière vérification le ${dateFormat.format(new Date(overview.lastScanAt))}`
              : ""}
          </p>
          <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
            Chaque fiche est vérifiée à son enregistrement et à chaque synchronisation Tourinsoft.
            Un signalement ignoré revient si les valeurs concernées changent.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 md:items-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={scanning}
            onClick={rescan}
          >
            <RefreshCw
              className={cn("mr-2 size-4", scanning && "animate-spin")}
              aria-hidden="true"
            />
            {scanning ? "Analyse en cours…" : "Relancer l'analyse"}
          </Button>
          {missingAltCount > 0 && missingAlts.national && (
            <>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={describing || !missingAlts.aiEnabled}
                onClick={describeMissing}
                aria-describedby="missing-alt-help"
              >
                <Sparkles className="mr-2 size-4" aria-hidden="true" />
                {describing
                  ? "Textes alternatifs en cours de génération…"
                  : "Générer les textes alternatifs manquants"}
              </Button>
              <p
                id="missing-alt-help"
                className="text-muted-foreground max-w-xs text-xs md:text-right"
              >
                {missingAlts.aiEnabled
                  ? `Images sans texte alternatif : ${missingAltScope(missingAlts)}. L'IA les décrit en français et en anglais, marquées « Généré par IA ».`
                  : `Images sans texte alternatif : ${missingAltScope(missingAlts)}. L'IA n'est pas disponible : rédigez-les depuis chaque fiche.`}
              </p>
            </>
          )}
        </div>
      </div>

      {tabs}

      <nav aria-label="Gravité">
        <ul className="flex flex-wrap gap-2">
          {[undefined, ...SEVERITIES].map((severity) => {
            const slug = severity ? SEVERITY_SLUGS[severity] : "tous"
            const current = query.gravite === slug
            // A rule of another severity would leave the list empty.
            const ruleSeverity = rules.find((rule) => rule.code === query.regle)?.severity
            const keepsRule = !severity || ruleSeverity === severity
            return (
              <li key={severity ?? "all"}>
                <Link
                  href={hrefFor({
                    ...query,
                    gravite: slug,
                    regle: keepsRule ? query.regle : undefined,
                  })}
                  aria-current={current ? "page" : undefined}
                  className={cn(ADMIN_CHIP, current && ADMIN_CHIP_SELECTED)}
                >
                  {severity ? SEVERITY_LABELS[severity] : "Tous"}
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs">
                    {severity ? severityTotals[severity] : allSeverities}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <form
        // Remounted on navigation so the selects follow the URL (reset link, severity chips).
        key={hrefFor(query)}
        onSubmit={filter}
        aria-label="Filtres"
        className="grid gap-4 rounded-xl border border-white/10 bg-white/5 p-4 md:grid-cols-2 lg:grid-cols-5 lg:items-end"
      >
        <FilterSelect
          id="quality-rule"
          name="regle"
          label="Règle"
          className="lg:col-span-2"
          defaultValue={query.regle}
          options={[
            { value: "", label: "Toutes les règles" },
            ...rules
              .filter(
                (rule) =>
                  query.gravite === "tous" || SEVERITY_SLUGS[rule.severity] === query.gravite
              )
              .map((rule) => ({
                value: rule.code,
                label: `${rule.labelFr} (${codeTotals[rule.code] ?? 0})`,
              })),
          ]}
        />
        <DepartmentSelect
          id="quality-department"
          defaultValue={query.departement}
          departments={departments}
        />
        <FilterSelect
          id="quality-state"
          name="etat"
          label="État"
          defaultValue={query.etat}
          options={STATE_OPTIONS}
        />
        <FilterSelect
          id="quality-published"
          name="publication"
          label="Publication"
          defaultValue={query.publication}
          options={PUBLISHED_OPTIONS}
        />
        <div className="flex flex-wrap items-center gap-2 md:col-span-2 lg:col-span-5">
          <p className="text-muted-foreground text-sm">La liste se met à jour à chaque choix.</p>
          <Link href="/admin/qualite" className={ADMIN_LINK_QUIET}>
            Réinitialiser
          </Link>
        </div>
      </form>

      {issues.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-muted-foreground">
            {page > 1 ? (
              <Link href={hrefFor(query)} className={ADMIN_LINK}>
                Revenir à la première page
              </Link>
            ) : query.etat === "ignores" ? (
              "Aucun signalement ignoré pour ces filtres."
            ) : query.gravite === "erreur" && !query.regle ? (
              <>
                Aucune erreur pour ces filtres.{" "}
                <Link href={hrefFor({ ...query, gravite: "a-verifier" })} className={ADMIN_LINK}>
                  Voir les points à vérifier
                </Link>
              </>
            ) : (
              "Aucun problème pour ces filtres."
            )}
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <label className="text-foreground inline-flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm">
              <input
                type="checkbox"
                checked={allChosen}
                onChange={() => setSelected(allChosen ? new Set() : new Set(pageIds))}
                className="size-5 shrink-0 accent-amber-500"
              />
              Tout sélectionner sur la page
            </label>
            {fixAllCount > 0 && matching && (
              <Button
                type="button"
                size="sm"
                variant={confirmFixAll ? "default" : "outline"}
                className="min-h-11"
                disabled={busy}
                onClick={() => {
                  if (!confirmFixAll) {
                    setConfirmFixAll(true)
                    return
                  }
                  setConfirmFixAll(false)
                  void run(() => applyQualitySuggestionsMatching(matching))
                }}
                onBlur={() => setConfirmFixAll(false)}
              >
                <Wand2 className="mr-2 size-4" aria-hidden="true" />
                {confirmFixAll
                  ? `Confirmer : corriger ${plural(fixAllCount, "signalement")}`
                  : `Corriger les ${fixAllCount} (toutes les pages)`}
              </Button>
            )}
          </div>

          <ul className="space-y-3" aria-label="Signalements">
            {issues.map((issue) => {
              const dept = departmentByEnum(issue.event.department)
              const checkboxId = `quality-issue-${issue.id}`
              return (
                <li
                  key={issue.id}
                  className={cn(
                    "flex gap-3 rounded-xl border border-white/10 bg-white/5 p-4",
                    selected.has(issue.id) && "border-amber-500/50"
                  )}
                >
                  <label
                    htmlFor={checkboxId}
                    className="-m-2 flex size-11 shrink-0 cursor-pointer items-start justify-center p-2"
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={selected.has(issue.id)}
                      onChange={() => toggle(issue.id)}
                      className="mt-0.5 size-5 shrink-0 accent-amber-500"
                    />
                    <span className="sr-only">
                      Sélectionner : {issue.messageFr} ({issue.event.titleFr})
                    </span>
                  </label>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={issue.severity} />
                      <span className="text-muted-foreground text-xs">
                        {ruleLabels.get(issue.code) ?? issue.code}
                      </span>
                      {!issue.event.published && <span className={ADMIN_TAG}>Non publiée</span>}
                    </div>
                    <p className="font-medium break-words text-white">
                      <Link href={editHref(issue)} className={ADMIN_LINK}>
                        {issue.event.titleFr}
                      </Link>
                      <span className="text-muted-foreground font-normal">
                        {issue.event.city ? ` · ${issue.event.city}` : ""}
                        {dept ? ` (${dept.code})` : ""}
                      </span>
                    </p>
                    <p className="text-sm break-words text-white/90">{issue.messageFr}</p>
                    {issue.suggestion && issue.code === "TEXT_SPELLING" && (
                      <p className="text-muted-foreground text-sm break-words">
                        Corrections : <span className="text-white">{issue.suggestion}</span>
                      </p>
                    )}
                    {issue.suggestion && issue.code !== "TEXT_SPELLING" && (
                      <p className="text-muted-foreground text-sm">
                        Proposition :{" "}
                        <span className="text-white">
                          « {formatSuggestion(issue.field, issue.suggestion)} »
                        </span>
                        {issue.field === "titleFr" ? " (à reporter depuis la fiche)" : ""}
                      </p>
                    )}
                    {issue.dismissedAt && (
                      <p className="text-muted-foreground text-xs">
                        Ignoré
                        {issue.dismissedByName ? ` par ${issue.dismissedByName}` : ""} le{" "}
                        {dateFormat.format(new Date(issue.dismissedAt))}
                        {issue.dismissNote ? ` — ${issue.dismissNote}` : ""}
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          <SelectionBar count={chosen.length} onClear={() => setSelected(new Set())}>
            {pricingEventIds.length > 0 && (
              <BulkPricing
                count={pricingEventIds.length}
                disabled={busy}
                onApply={(pricingType) =>
                  run(() => setEventsPricingType(pricingEventIds, pricingType))
                }
              />
            )}
            {fixableChosen.length > 0 && (
              <Button
                type="button"
                className="min-h-11"
                disabled={busy}
                onClick={() => run(() => applyQualitySuggestions(fixableChosen.map((i) => i.id)))}
              >
                <Wand2 className="size-4" aria-hidden="true" />
                Appliquer les corrections ({fixableChosen.length})
              </Button>
            )}
            {openChosen.length > 0 && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={busy}
                onClick={() => setDismissIds(openChosen.map((issue) => issue.id))}
              >
                Ce n&apos;est pas un problème ({openChosen.length})
              </Button>
            )}
            {dismissedChosen.length > 0 && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={busy}
                onClick={() => run(() => restoreQualityIssues(dismissedChosen.map((i) => i.id)))}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Rétablir ({dismissedChosen.length})
              </Button>
            )}
          </SelectionBar>

          <AdminPagination
            currentPage={page}
            totalPages={totalPages}
            baseUrl="/admin/qualite"
            searchParams={{ ...query }}
          />
        </>
      )}

      <DismissDialog
        open={dismissIds.length > 0}
        onOpenChange={(isOpen) => !isOpen && setDismissIds([])}
        count={dismissIds.length}
        onConfirm={(note) => run(() => dismissQualityIssues(dismissIds, note))}
      />
    </div>
  )
}
