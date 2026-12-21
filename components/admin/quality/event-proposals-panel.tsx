"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, ChevronDown, Search, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  ProposalDetails,
  ProposalSource,
  proposalFieldLabel,
} from "@/components/admin/quality/proposal-details"
import {
  acceptProposalsAction,
  proposeForEvent,
  rejectProposalsAction,
  type AgentSettings,
  type EventProposal,
} from "@/lib/actions/quality-agent"
import { NO_AI_EXPLANATION } from "@/lib/quality/agent/targets"
import { ADMIN_NOTE } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

type EventProposalsPanelProps = {
  eventId: string
  proposals: EventProposal[]
  settings: AgentSettings
  /** Open issues the assistant knows how to look for. */
  searchableIssues: number
  /** Unsaved form edits: validating reloads the form, so they must be saved first. */
  dirty: boolean
}

/** Values the assistant found for this event's issues: the editor validates or rejects each. */
export const EventProposalsPanel = ({
  eventId,
  proposals,
  settings,
  searchableIssues,
  dirty,
}: EventProposalsPanelProps) => {
  const router = useRouter()
  const [busy, setBusy] = useState<"search" | "decide" | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const open = proposals.filter((proposal) => proposal.status === "PROPOSED")
  const notFound = proposals.filter((proposal) => proposal.status === "NOT_FOUND")
  const chosen = open.filter((proposal) => selected.has(proposal.id)).map((p) => p.id)
  const allChosen = open.length > 0 && chosen.length === open.length

  const toggle = (id: string) =>
    setSelected((ids) => {
      const next = new Set(ids)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const search = async () => {
    setBusy("search")
    try {
      const result = await proposeForEvent(eventId)
      if (result.success) toast.success(result.message)
      else toast.error(result.message)
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  const decide = async (ids: string[], accept: boolean) => {
    setBusy("decide")
    try {
      const result = await (accept ? acceptProposalsAction(ids) : rejectProposalsAction(ids))
      if (!result.success) {
        toast.error(result.message)
        return
      }
      toast.success(result.message)
      setSelected(new Set())
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  if (!open.length && !notFound.length && !searchableIssues) return null
  const deciding = busy !== null || dirty

  return (
    <section
      id="propositions"
      aria-labelledby="proposals-heading"
      aria-busy={busy !== null}
      className="space-y-4 rounded-xl border border-white/20 bg-white/5 p-4 md:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl space-y-1">
          <h2
            id="proposals-heading"
            className="font-display flex items-center gap-2 text-lg font-medium text-white"
          >
            <Sparkles className="text-ed-mute size-4" aria-hidden="true" />
            Assistant de correction{open.length ? ` (${open.length})` : ""}
          </h2>
          <p className="text-sm text-white/80">
            L&apos;assistant cherche les valeurs manquantes dans la fiche, sur le site de
            l&apos;organisateur et dans la liste officielle des communes. Chaque proposition cite sa
            source ; rien n&apos;est modifié sans votre validation.
          </p>
          {!settings.aiConfigured && (
            <p role="note" className="text-foreground text-sm font-medium">
              {NO_AI_EXPLANATION}
            </p>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={busy !== null}
          onClick={search}
        >
          <Search className="mr-2 size-4" aria-hidden="true" />
          {busy === "search" ? "Recherche en cours…" : "Chercher des propositions"}
        </Button>
      </div>

      {dirty && open.length > 0 && (
        <p role="status" className={cn(ADMIN_NOTE, "px-3 py-2 text-sm")}>
          Enregistrez d&apos;abord vos modifications du formulaire : valider une proposition
          recharge la fiche.
        </p>
      )}

      {open.length === 0 && searchableIssues > 0 && (
        <p className="text-muted-foreground text-sm">
          Aucune proposition en attente. Lancez une recherche pour les{" "}
          {searchableIssues > 1 ? `${searchableIssues} points` : "points"} que l&apos;assistant sait
          traiter.
        </p>
      )}

      {open.length > 0 && (
        <>
          {open.length > 1 && (
            <div
              role="toolbar"
              aria-label="Actions sur les propositions"
              className="flex flex-wrap items-center gap-2"
            >
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm text-white">
                <input
                  type="checkbox"
                  checked={allChosen}
                  onChange={() =>
                    setSelected(allChosen ? new Set() : new Set(open.map((p) => p.id)))
                  }
                  className="size-5 shrink-0 accent-amber-500"
                />
                Tout sélectionner
              </label>
              <Button
                type="button"
                size="sm"
                className="min-h-11"
                disabled={deciding || chosen.length === 0}
                onClick={() => decide(chosen, true)}
              >
                <Check className="mr-2 size-4" aria-hidden="true" />
                Valider les propositions{chosen.length ? ` (${chosen.length})` : ""}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-11"
                disabled={busy !== null || chosen.length === 0}
                onClick={() => decide(chosen, false)}
              >
                <X className="mr-2 size-4" aria-hidden="true" />
                Rejeter la sélection
              </Button>
            </div>
          )}

          <ul className="space-y-3" aria-label="Propositions">
            {open.map((proposal) => {
              const label = proposalFieldLabel(proposal.field)
              const checkboxId = `proposal-${proposal.id}`
              return (
                <li
                  key={proposal.id}
                  className={cn(
                    "bg-background flex gap-3 rounded-lg border border-white/10 p-3",
                    selected.has(proposal.id) && "border-amber-500/50"
                  )}
                >
                  {open.length > 1 && (
                    <label
                      htmlFor={checkboxId}
                      className="-m-2 flex size-11 shrink-0 cursor-pointer items-start justify-center p-2"
                    >
                      <input
                        id={checkboxId}
                        type="checkbox"
                        checked={selected.has(proposal.id)}
                        onChange={() => toggle(proposal.id)}
                        className="mt-0.5 size-5 shrink-0 accent-amber-500"
                      />
                      <span className="sr-only">Sélectionner : {label}</span>
                    </label>
                  )}
                  <div className="min-w-0 flex-1 space-y-3">
                    <h3 className="text-foreground text-sm font-semibold">{label}</h3>
                    <ProposalDetails proposal={proposal} />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="min-h-11"
                        disabled={deciding}
                        onClick={() => decide([proposal.id], true)}
                      >
                        <Check className="mr-2 size-4" aria-hidden="true" />
                        Valider
                        <span className="sr-only"> : {label}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-h-11"
                        disabled={busy !== null}
                        onClick={() => decide([proposal.id], false)}
                      >
                        <X className="mr-2 size-4" aria-hidden="true" />
                        Rejeter
                        <span className="sr-only"> : {label}</span>
                      </Button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {notFound.length > 0 && (
        <details className="group rounded-lg border border-white/10">
          <summary className="text-muted-foreground flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm hover:text-white focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none">
            <ChevronDown
              className="size-4 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
            Introuvable :{" "}
            {notFound.map((proposal) => proposalFieldLabel(proposal.field)).join(", ")}
          </summary>
          <ul className="space-y-2 px-3 pb-3">
            {notFound.map((proposal) => (
              <li key={proposal.id} className="border-t border-white/10 pt-2 text-sm">
                <p className="font-medium text-white">{proposalFieldLabel(proposal.field)}</p>
                <p className="text-muted-foreground">
                  Sources consultées :{" "}
                  {proposal.source.split(" · ").map((source, index) => (
                    <span key={source}>
                      {index > 0 && " · "}
                      <ProposalSource source={source} />
                    </span>
                  ))}
                </p>
                {proposal.rationale && <p className="text-white/70">{proposal.rationale}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
