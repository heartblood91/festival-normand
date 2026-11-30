"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react"
import { Link, useRouter } from "@/lib/i18n/routing"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  ProposalDetails,
  ProposalSource,
  proposalFieldLabel,
} from "@/components/admin/quality/proposal-details"
import {
  acceptProposalsAction,
  rejectProposalsAction,
  type ProposalsOverview,
} from "@/lib/actions/quality-agent"
import { DEPARTMENTS, departmentByEnum } from "@/lib/festival/departments"
import { PROPOSAL_FIELDS } from "@/lib/quality/agent/targets"
import { cn } from "@/lib/utils"

type ProposalsQuery = { champ?: string; departement?: string; statut?: string }

type AdminProposalsProps = {
  overview: ProposalsOverview
  query: ProposalsQuery
  tabs: React.ReactNode
  /** The background search launcher and its progress. */
  runPanel: React.ReactNode
}

const SELECT_CLASS =
  "mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"

const LINK_BUTTON_CLASS =
  "inline-flex min-h-11 items-center gap-1 rounded-lg border border-white/10 px-3 text-sm text-white hover:border-white/30 focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"

const hrefFor = (query: ProposalsQuery & { page?: number }) => {
  const params = new URLSearchParams({ vue: "propositions" })
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "" && !(key === "page" && value === 1)) {
      params.set(key, String(value))
    }
  }
  return `/admin/qualite?${params.toString()}`
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`

/** Assistant proposals across events: validate or reject them one by one or in bulk. */
export const AdminProposals = ({ overview, query, tabs, runPanel }: AdminProposalsProps) => {
  const router = useRouter()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const { proposals, total, page, totalPages, fieldTotals } = overview
  const notFoundView = query.statut === "introuvable"

  const pageIds = proposals.map((proposal) => proposal.id)
  const chosen = pageIds.filter((id) => selected.has(id))
  const allChosen = pageIds.length > 0 && chosen.length === pageIds.length

  const toggle = (id: string) =>
    setSelected((ids) => {
      const next = new Set(ids)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const decide = async (ids: string[], accept: boolean) => {
    setBusy(true)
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
      setBusy(false)
    }
  }

  const filter = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const value = (name: string) => (data.get(name) as string | null) || undefined
    router.push(
      hrefFor({
        champ: value("champ"),
        departement: value("departement"),
        statut: value("statut"),
      })
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-amber-500">Qualité des fiches</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {notFoundView
            ? `${plural(total, "valeur")} introuvable${total > 1 ? "s" : ""}`
            : `${plural(total, "proposition")} de l'assistant à valider`}
        </p>
        <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
          Chaque proposition cite sa source : la fiche, le site de l&apos;organisateur, la liste
          officielle des communes ou l&apos;image. Valider écrit la valeur dans la fiche, la protège
          de la synchronisation Tourinsoft et relance le contrôle qualité.
        </p>
      </div>

      {tabs}

      {runPanel}

      <form
        onSubmit={filter}
        aria-label="Filtres"
        className="grid gap-4 rounded-xl border border-white/10 bg-white/5 p-4 md:grid-cols-4 md:items-end"
      >
        <div>
          <Label htmlFor="proposals-status" className="text-muted-foreground">
            Résultat
          </Label>
          <select
            id="proposals-status"
            name="statut"
            defaultValue={query.statut ?? ""}
            className={SELECT_CLASS}
          >
            <option value="" className="bg-background">
              Propositions à valider
            </option>
            <option value="introuvable" className="bg-background">
              Valeurs introuvables
            </option>
          </select>
        </div>
        <div>
          <Label htmlFor="proposals-field" className="text-muted-foreground">
            Champ
          </Label>
          <select
            id="proposals-field"
            name="champ"
            defaultValue={query.champ ?? ""}
            className={SELECT_CLASS}
          >
            <option value="" className="bg-background">
              Tous les champs
            </option>
            {PROPOSAL_FIELDS.filter((field) => fieldTotals[field] || field === query.champ).map(
              (field) => (
                <option key={field} value={field} className="bg-background">
                  {proposalFieldLabel(field)} ({fieldTotals[field] ?? 0})
                </option>
              )
            )}
          </select>
        </div>
        <div>
          <Label htmlFor="proposals-department" className="text-muted-foreground">
            Département
          </Label>
          <select
            id="proposals-department"
            name="departement"
            defaultValue={query.departement ?? ""}
            className={SELECT_CLASS}
          >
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
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="min-h-11">
            Filtrer
          </Button>
          <Link
            href={hrefFor({})}
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-white/80 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"
          >
            Réinitialiser
          </Link>
        </div>
      </form>

      {proposals.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-muted-foreground">
            {page > 1 ? (
              <Link href={hrefFor(query)} className="text-amber-300 underline">
                Revenir à la première page
              </Link>
            ) : notFoundView ? (
              "Aucune valeur introuvable."
            ) : (
              "Aucune proposition à valider. Lancez une recherche ci-dessus."
            )}
          </p>
        </div>
      ) : (
        <>
          {!notFoundView && (
            <div
              role="toolbar"
              aria-label="Actions sur la sélection"
              className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0f172a]/95 p-3 backdrop-blur-xl"
            >
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm text-white">
                <input
                  type="checkbox"
                  checked={allChosen}
                  onChange={() => setSelected(allChosen ? new Set() : new Set(pageIds))}
                  className="size-5 accent-amber-500"
                />
                Tout sélectionner sur la page
              </label>
              <span className="text-muted-foreground text-sm" aria-live="polite">
                {chosen.length ? plural(chosen.length, "sélectionnée") : ""}
              </span>
              <div className="flex flex-wrap gap-2 md:ml-auto">
                <Button
                  type="button"
                  size="sm"
                  className="min-h-11"
                  disabled={busy || chosen.length === 0}
                  onClick={() => decide(chosen, true)}
                >
                  <Check className="mr-2 size-4" aria-hidden="true" />
                  Valider les propositions{chosen.length ? ` (${chosen.length})` : ""}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  disabled={busy || chosen.length === 0}
                  onClick={() => decide(chosen, false)}
                >
                  <X className="mr-2 size-4" aria-hidden="true" />
                  Rejeter{chosen.length ? ` (${chosen.length})` : ""}
                </Button>
              </div>
            </div>
          )}

          <ul
            className="space-y-3"
            aria-label={notFoundView ? "Valeurs introuvables" : "Propositions"}
          >
            {proposals.map((proposal) => {
              const dept = departmentByEnum(proposal.event.department)
              const label = proposalFieldLabel(proposal.field)
              const checkboxId = `proposal-${proposal.id}`
              return (
                <li
                  key={proposal.id}
                  className={cn(
                    "flex gap-3 rounded-xl border border-white/10 bg-white/5 p-4",
                    selected.has(proposal.id) && "border-amber-500/50"
                  )}
                >
                  {!notFoundView && (
                    <label
                      htmlFor={checkboxId}
                      className="-m-2 flex size-11 shrink-0 cursor-pointer items-start justify-center p-2"
                    >
                      <input
                        id={checkboxId}
                        type="checkbox"
                        checked={selected.has(proposal.id)}
                        onChange={() => toggle(proposal.id)}
                        className="mt-0.5 size-5 accent-amber-500"
                      />
                      <span className="sr-only">
                        Sélectionner : {label} ({proposal.event.titleFr})
                      </span>
                    </label>
                  )}
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="space-y-1">
                      <p className="font-medium break-words text-white">
                        <Link
                          href={`/admin/events/${proposal.event.id}/edit#propositions`}
                          className="text-amber-300 underline decoration-amber-300/40 underline-offset-4 hover:decoration-amber-300 focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"
                        >
                          {proposal.event.titleFr}
                        </Link>
                        <span className="text-muted-foreground font-normal">
                          {proposal.event.city ? ` · ${proposal.event.city}` : ""}
                          {dept ? ` (${dept.code})` : ""}
                        </span>
                        {!proposal.event.published && (
                          <span className="ml-2 rounded-full border border-white/15 px-2 py-0.5 text-xs font-normal text-white/70">
                            Brouillon
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-amber-200">{label}</p>
                    </div>
                    {notFoundView ? (
                      <div className="space-y-1 text-sm">
                        <p className="text-muted-foreground">
                          Sources consultées :{" "}
                          {proposal.source.split(" · ").map((source, index) => (
                            <span key={source}>
                              {index > 0 && " · "}
                              <ProposalSource source={source} />
                            </span>
                          ))}
                        </p>
                        {proposal.rationale && (
                          <p className="text-white/70">{proposal.rationale}</p>
                        )}
                      </div>
                    ) : (
                      <>
                        <ProposalDetails proposal={proposal} />
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            className="min-h-11"
                            disabled={busy}
                            onClick={() => decide([proposal.id], true)}
                          >
                            Valider
                            <span className="sr-only">
                              {" "}
                              : {label} ({proposal.event.titleFr})
                            </span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="min-h-11"
                            disabled={busy}
                            onClick={() => decide([proposal.id], false)}
                          >
                            Rejeter
                            <span className="sr-only">
                              {" "}
                              : {label} ({proposal.event.titleFr})
                            </span>
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          {totalPages > 1 && (
            <nav
              aria-label="Pagination"
              className="flex flex-wrap items-center justify-between gap-2"
            >
              {page > 1 ? (
                <Link href={hrefFor({ ...query, page: page - 1 })} className={LINK_BUTTON_CLASS}>
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  Précédente
                </Link>
              ) : (
                <span />
              )}
              <p className="text-muted-foreground text-sm">
                Page {page} sur {totalPages}
              </p>
              {page < totalPages ? (
                <Link href={hrefFor({ ...query, page: page + 1 })} className={LINK_BUTTON_CLASS}>
                  Suivante
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </div>
  )
}
