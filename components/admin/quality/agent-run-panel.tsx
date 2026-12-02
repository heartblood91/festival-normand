"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Play, RotateCcw, Square } from "lucide-react"
import { useRouter } from "@/lib/i18n/routing"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  cancelAgentRun,
  getLatestAgentRun,
  resumeAgentRun,
  startAgentRun,
  type AgentRunView,
} from "@/lib/actions/quality-agent"
import { DEPARTMENTS } from "@/lib/festival/departments"
import { NO_AI_EXPLANATION } from "@/lib/quality/agent/targets"
import type { Department } from "@prisma/client"

type AgentRunPanelProps = {
  run: AgentRunView | null
  aiConfigured: boolean
  model: string
  /** Rules the assistant handles, for the launcher's filter. */
  rules: { code: string; labelFr: string; aiOnly: boolean }[]
  eventsToSearch: number
  maxEvents: number
}

const POLL_MS = 3000

const SELECT_CLASS =
  "mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"

const STATUS_LABELS: Record<AgentRunView["status"], string> = {
  RUNNING: "En cours",
  DONE: "Terminée",
  CANCELLED: "Arrêtée",
  FAILED: "Échouée",
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Paris",
})

const usd = (value: number) =>
  `${value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })} $`

const tokens = (value: number) => value.toLocaleString("fr-FR")

/** Starts, follows, stops and resumes the background search over many events. */
export const AgentRunPanel = ({
  run: initialRun,
  aiConfigured,
  model,
  rules,
  eventsToSearch,
  maxEvents,
}: AgentRunPanelProps) => {
  const router = useRouter()
  const [run, setRun] = useState(initialRun)
  const [busy, setBusy] = useState(false)
  const live = run?.status === "RUNNING" && !run.interrupted

  useEffect(() => setRun(initialRun), [initialRun])

  // Follows a live run; the proposal list reloads when it ends.
  useEffect(() => {
    if (!live) return
    const timer = window.setInterval(async () => {
      const next = await getLatestAgentRun()
      setRun(next)
      if (!next || next.status !== "RUNNING" || next.interrupted) router.refresh()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [live, router])

  const act = async (action: () => Promise<{ success: boolean; message: string }>) => {
    setBusy(true)
    try {
      const result = await action()
      if (result.success) toast.success(result.message)
      else toast.error(result.message)
      setRun(await getLatestAgentRun())
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  const start = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const code = (data.get("regle") as string | null) || undefined
    const departmentCode = data.get("departement") as string | null
    const department = DEPARTMENTS.find((dept) => dept.code === departmentCode)?.enum as
      | Department
      | undefined
    act(() => startAgentRun({ code, department }))
  }

  const percent = run && run.total ? Math.round((run.processed / run.total) * 100) : 0
  const resumable = run && !live && run.processed < run.total

  return (
    <section
      aria-labelledby="agent-run-heading"
      className="space-y-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 md:p-6"
    >
      <div className="space-y-1">
        <h2 id="agent-run-heading" className="font-serif text-lg font-semibold text-white">
          Recherche par lot
        </h2>
        <p className="max-w-2xl text-sm text-white/80">
          L&apos;assistant examine jusqu&apos;à {maxEvents} fiches par lot, trois à la fois, en
          arrière-plan : vous pouvez quitter la page. Il ne modifie rien : ses propositions
          attendent votre validation ci-dessous.{" "}
          {eventsToSearch > 0
            ? `${eventsToSearch} fiche${eventsToSearch > 1 ? "s ont" : " a"} des points à examiner.`
            : "Aucune fiche n'a de point à examiner."}
        </p>
        {aiConfigured ? (
          model && <p className="text-muted-foreground text-xs">Modèle : {model}</p>
        ) : (
          <p role="note" className="text-sm text-amber-200">
            {NO_AI_EXPLANATION}
          </p>
        )}
      </div>

      <form
        onSubmit={start}
        aria-label="Lancer une recherche"
        className="grid gap-4 md:grid-cols-3 md:items-end"
      >
        <div>
          <Label htmlFor="run-rule" className="text-muted-foreground">
            Signalement
          </Label>
          <select id="run-rule" name="regle" defaultValue="" className={SELECT_CLASS}>
            <option value="" className="bg-background">
              Tous ceux que l&apos;assistant sait traiter
            </option>
            {rules.map((rule) => (
              <option
                key={rule.code}
                value={rule.code}
                disabled={rule.aiOnly && !aiConfigured}
                className="bg-background"
              >
                {rule.labelFr}
                {rule.aiOnly && !aiConfigured ? " (clé IA requise)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="run-department" className="text-muted-foreground">
            Département
          </Label>
          <select id="run-department" name="departement" defaultValue="" className={SELECT_CLASS}>
            <option value="" className="bg-background">
              Tous
            </option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept.code} value={dept.code} className="bg-background">
                {dept.nameFr} ({dept.code})
              </option>
            ))}
          </select>
        </div>
        <div>
          <Button type="submit" className="min-h-11" disabled={busy || live}>
            <Play className="mr-2 size-4" aria-hidden="true" />
            Lancer la recherche
          </Button>
        </div>
      </form>

      {run && (
        <div className="space-y-3 rounded-lg border border-white/10 bg-[#0f172a]/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-white">
              Dernière recherche : <strong>{STATUS_LABELS[run.status]}</strong>
              {run.interrupted ? " (interrompue)" : ""}
              <span className="text-muted-foreground">
                {" "}
                · lancée {run.startedByName ? `par ${run.startedByName} ` : ""}le{" "}
                {dateFormat.format(new Date(run.startedAt))}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {live && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  disabled={busy}
                  onClick={() => act(() => cancelAgentRun(run.id))}
                >
                  <Square className="mr-2 size-4" aria-hidden="true" />
                  Arrêter
                </Button>
              )}
              {resumable && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  disabled={busy}
                  onClick={() => act(() => resumeAgentRun(run.id))}
                >
                  <RotateCcw className="mr-2 size-4" aria-hidden="true" />
                  Reprendre ({run.total - run.processed} fiche
                  {run.total - run.processed > 1 ? "s" : ""})
                </Button>
              )}
            </div>
          </div>
          <div>
            <div
              role="progressbar"
              aria-label="Progression de la recherche"
              aria-valuemin={0}
              aria-valuemax={run.total}
              aria-valuenow={run.processed}
              aria-valuetext={`${run.processed} fiches sur ${run.total}`}
              className="h-2 overflow-hidden rounded-full bg-white/10"
            >
              <div
                className="h-full bg-amber-500 transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="text-muted-foreground mt-1 text-sm" aria-live="polite">
              {run.processed} / {run.total} fiches · {run.proposalCount} proposition
              {run.proposalCount > 1 ? "s" : ""} · {run.notFoundCount} introuvable
              {run.notFoundCount > 1 ? "s" : ""}
              {run.failureCount ? ` · ${run.failureCount} en échec` : ""}
            </p>
          </div>
          <p className="text-muted-foreground text-xs">
            Coût : {usd(run.costUsd)} sur un plafond de {usd(run.maxCostUsd)} · {run.aiCalls} appel
            {run.aiCalls > 1 ? "s" : ""} IA · {tokens(run.promptTokens)} jetons lus,{" "}
            {tokens(run.completionTokens)} écrits
            {run.model ? ` · ${run.model}` : ""}
          </p>
          {run.lastError && <p className="text-sm text-amber-200">{run.lastError}</p>}
        </div>
      )}
    </section>
  )
}
