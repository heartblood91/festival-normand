"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Check, X } from "lucide-react"
import { Link, useRouter } from "@/lib/i18n/routing"
import { Button } from "@/components/ui/button"
import {
  DepartmentSelect,
  FilterSelect,
  type DepartmentOption,
} from "@/components/admin/quality/filter-select"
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
import { departmentByEnum } from "@/lib/festival/departments"
import { PROPOSAL_FIELDS } from "@/lib/quality/agent/targets"
import { ADMIN_H1, ADMIN_LINK, ADMIN_LINK_QUIET, ADMIN_TAG } from "@/lib/ui/classes"
import { AdminPagination } from "@/components/admin/shared/admin-pagination"
import { SelectionBar } from "@/components/admin/shared/selection-bar"
import { cn } from "@/lib/utils"

type ProposalsQuery = { champ?: string; departement?: string; statut?: string }

type AdminProposalsProps = {
  overview: ProposalsOverview
  query: ProposalsQuery
  tabs: React.ReactNode
  /** The background search launcher and its progress. */
  runPanel: React.ReactNode
  /** Departments this editor can filter on. */
  departments: DepartmentOption[]
}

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
export const AdminProposals = ({
  overview,
  query,
  tabs,
  runPanel,
  departments,
}: AdminProposalsProps) => {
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
        <h1 className={ADMIN_H1}>Fiches à corriger</h1>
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
        // Remounted on navigation so the selects follow the URL.
        key={hrefFor(query)}
        onSubmit={filter}
        aria-label="Filtres"
        className="grid gap-4 rounded-xl border border-white/10 bg-white/5 p-4 md:grid-cols-4 md:items-end"
      >
        <FilterSelect
          id="proposals-status"
          name="statut"
          label="Résultat"
          defaultValue={query.statut}
          options={[
            { value: "", label: "Propositions à valider" },
            { value: "introuvable", label: "Valeurs introuvables" },
          ]}
        />
        <FilterSelect
          id="proposals-field"
          name="champ"
          label="Champ"
          defaultValue={query.champ}
          options={[
            { value: "", label: "Tous les champs" },
            ...PROPOSAL_FIELDS.filter((field) => fieldTotals[field] || field === query.champ).map(
              (field) => ({
                value: field,
                label: `${proposalFieldLabel(field)} (${fieldTotals[field] ?? 0})`,
              })
            ),
          ]}
        />
        <DepartmentSelect
          id="proposals-department"
          defaultValue={query.departement}
          departments={departments}
        />
        <div>
          <Link href={hrefFor({})} className={ADMIN_LINK_QUIET}>
            Réinitialiser
          </Link>
        </div>
      </form>

      {proposals.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-muted-foreground">
            {page > 1 ? (
              <Link href={hrefFor(query)} className={ADMIN_LINK}>
                Revenir à la première page
              </Link>
            ) : notFoundView ? (
              "Aucune valeur introuvable."
            ) : runPanel ? (
              "Aucune proposition à valider. Lancez une recherche ci-dessus."
            ) : (
              "Aucune proposition à valider."
            )}
          </p>
        </div>
      ) : (
        <>
          {!notFoundView && (
            <label className="text-foreground inline-flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm">
              <input
                type="checkbox"
                checked={allChosen}
                onChange={() => setSelected(allChosen ? new Set() : new Set(pageIds))}
                className="size-5 shrink-0 accent-amber-500"
              />
              Tout sélectionner sur la page
            </label>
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
                        className="mt-0.5 size-5 shrink-0 accent-amber-500"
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
                          className={ADMIN_LINK}
                        >
                          {proposal.event.titleFr}
                        </Link>
                        <span className="text-muted-foreground font-normal">
                          {proposal.event.city ? ` · ${proposal.event.city}` : ""}
                          {dept ? ` (${dept.code})` : ""}
                        </span>
                        {!proposal.event.published && (
                          <span className={cn(ADMIN_TAG, "ml-2")}>Non publiée</span>
                        )}
                      </p>
                      <p className="text-muted-foreground text-sm">{label}</p>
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

          <SelectionBar count={chosen.length} onClear={() => setSelected(new Set())}>
            <Button
              type="button"
              className="min-h-11"
              disabled={busy}
              onClick={() => decide(chosen, true)}
            >
              <Check className="size-4" aria-hidden="true" />
              Valider ({chosen.length})
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={busy}
              onClick={() => decide(chosen, false)}
            >
              <X className="size-4" aria-hidden="true" />
              Rejeter ({chosen.length})
            </Button>
          </SelectionBar>

          <AdminPagination
            currentPage={page}
            totalPages={totalPages}
            baseUrl="/admin/qualite"
            searchParams={{ vue: "propositions", ...query }}
          />
        </>
      )}
    </div>
  )
}
