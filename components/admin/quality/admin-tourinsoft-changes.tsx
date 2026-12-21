"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Check, UserCheck } from "lucide-react"
import { Link, useRouter } from "@/lib/i18n/routing"
import { Button } from "@/components/ui/button"
import {
  DepartmentSelect,
  FilterSelect,
  type DepartmentOption,
} from "@/components/admin/quality/filter-select"
import { ChangeDiff } from "@/components/admin/tourinsoft/change-diff"
import {
  resolveTourinsoftChangesAction,
  type TourinsoftChangesOverview,
} from "@/lib/actions/tourinsoft-changes"
import { departmentByEnum } from "@/lib/festival/departments"
import type { ChangeDecision } from "@/lib/tourinsoft/changes"
import { changeFieldLabel } from "@/lib/tourinsoft/change-display"
import { TRACKED_FIELDS } from "@/lib/tourinsoft/tracked-fields"
import { ADMIN_H1, ADMIN_LINK, ADMIN_LINK_QUIET, ADMIN_TAG } from "@/lib/ui/classes"
import { AdminPagination } from "@/components/admin/shared/admin-pagination"
import { SelectionBar } from "@/components/admin/shared/selection-bar"
import { cn } from "@/lib/utils"

type ChangesQuery = { champ?: string; departement?: string }

type AdminTourinsoftChangesProps = {
  overview: TourinsoftChangesOverview
  query: ChangesQuery
  tabs: React.ReactNode
  /** Departments this editor can filter on. */
  departments: DepartmentOption[]
}

const hrefFor = (query: ChangesQuery & { page?: number }) => {
  const params = new URLSearchParams({ vue: "tourinsoft" })
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "" && !(key === "page" && value === 1)) {
      params.set(key, String(value))
    }
  }
  return `/admin/qualite?${params.toString()}`
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`

/** Tourinsoft values waiting on events an editor acted on, across events, with bulk choices. */
export const AdminTourinsoftChanges = ({
  overview,
  query,
  tabs,
  departments,
}: AdminTourinsoftChangesProps) => {
  const router = useRouter()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const { changes, total, page, totalPages, eventCount, fieldTotals } = overview

  const pageIds = changes.map((change) => change.id)
  const chosen = pageIds.filter((id) => selected.has(id))
  const allChosen = pageIds.length > 0 && chosen.length === pageIds.length

  const toggle = (id: string) =>
    setSelected((ids) => {
      const next = new Set(ids)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const resolve = async (ids: string[], decision: ChangeDecision) => {
    setBusy(true)
    try {
      const result = await resolveTourinsoftChangesAction(ids, decision)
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
    router.push(hrefFor({ champ: value("champ"), departement: value("departement") }))
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className={ADMIN_H1}>Fiches à corriger</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {plural(total, "modification")} Tourinsoft en attente sur {plural(eventCount, "fiche")}
        </p>
        <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
          Tourinsoft a changé ces champs sur des fiches où un éditeur est déjà intervenu. La
          synchronisation garde la version en ligne tant que personne n&apos;a choisi. Vous pouvez
          prendre la valeur Tourinsoft ou garder celle en ligne. Dans les deux cas, le prochain
          changement Tourinsoft vous sera aussi proposé.
        </p>
      </div>

      {tabs}

      <form
        // Remounted on navigation so the selects follow the URL.
        key={hrefFor(query)}
        onSubmit={filter}
        aria-label="Filtres"
        className="grid gap-4 rounded-xl border border-white/10 bg-white/5 p-4 md:grid-cols-3 md:items-end"
      >
        <FilterSelect
          id="changes-field"
          name="champ"
          label="Champ"
          defaultValue={query.champ}
          options={[
            { value: "", label: "Tous les champs" },
            ...TRACKED_FIELDS.filter((field) => fieldTotals[field] || field === query.champ).map(
              (field) => ({
                value: field,
                label: `${changeFieldLabel(field)} (${fieldTotals[field] ?? 0})`,
              })
            ),
          ]}
        />
        <DepartmentSelect
          id="changes-department"
          defaultValue={query.departement}
          departments={departments}
        />
        <div>
          <Link href={hrefFor({})} className={ADMIN_LINK_QUIET}>
            Réinitialiser
          </Link>
        </div>
      </form>

      {changes.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-muted-foreground">
            {page > 1 ? (
              <Link href={hrefFor(query)} className={ADMIN_LINK}>
                Revenir à la première page
              </Link>
            ) : (
              "Aucune modification Tourinsoft en attente."
            )}
          </p>
        </div>
      ) : (
        <>
          <label className="text-foreground inline-flex min-h-11 cursor-pointer items-center gap-2 px-1 text-sm">
            <input
              type="checkbox"
              checked={allChosen}
              onChange={() => setSelected(allChosen ? new Set() : new Set(pageIds))}
              className="size-5 shrink-0 accent-amber-500"
            />
            Tout sélectionner sur la page
          </label>

          <ul className="space-y-3" aria-label="Modifications Tourinsoft">
            {changes.map((change) => {
              const dept = departmentByEnum(change.event.department)
              const label = changeFieldLabel(change.field)
              const checkboxId = `tourinsoft-change-${change.id}`
              return (
                <li
                  key={change.id}
                  className={cn(
                    "flex gap-3 rounded-xl border border-white/10 bg-white/5 p-4",
                    selected.has(change.id) && "border-amber-500/50"
                  )}
                >
                  <label
                    htmlFor={checkboxId}
                    className="-m-2 flex size-11 shrink-0 cursor-pointer items-start justify-center p-2"
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={selected.has(change.id)}
                      onChange={() => toggle(change.id)}
                      className="mt-0.5 size-5 shrink-0 accent-amber-500"
                    />
                    <span className="sr-only">
                      Sélectionner : {label} ({change.event.titleFr})
                    </span>
                  </label>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="space-y-1">
                      <p className="font-medium break-words text-white">
                        <Link
                          href={`/admin/events/${change.event.id}/edit#modifications-tourinsoft`}
                          className={ADMIN_LINK}
                        >
                          {change.event.titleFr}
                        </Link>
                        <span className="text-muted-foreground font-normal">
                          {change.event.city ? ` · ${change.event.city}` : ""}
                          {dept ? ` (${dept.code})` : ""}
                        </span>
                        {!change.event.published && (
                          <span className={cn(ADMIN_TAG, "ml-2")}>Non publiée</span>
                        )}
                      </p>
                      <p className="text-muted-foreground text-sm">
                        Tourinsoft a modifié ce champ : {label}
                      </p>
                    </div>
                    <ChangeDiff
                      field={change.field}
                      previousValue={change.previousValue}
                      editorValue={change.editorValue}
                      upstreamValue={change.upstreamValue}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-h-11"
                        disabled={busy}
                        onClick={() => resolve([change.id], "accept")}
                      >
                        Prendre la version Tourinsoft
                        <span className="sr-only">
                          {" "}
                          : {label} ({change.event.titleFr})
                        </span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-11"
                        disabled={busy}
                        onClick={() => resolve([change.id], "keep")}
                      >
                        Garder la version en ligne
                        <span className="sr-only">
                          {" "}
                          : {label} ({change.event.titleFr})
                        </span>
                      </Button>
                    </div>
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
              onClick={() => resolve(chosen, "accept")}
            >
              <Check className="size-4" aria-hidden="true" />
              Prendre la version Tourinsoft ({chosen.length})
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={busy}
              onClick={() => resolve(chosen, "keep")}
            >
              <UserCheck className="size-4" aria-hidden="true" />
              Garder la version en ligne ({chosen.length})
            </Button>
          </SelectionBar>

          <AdminPagination
            currentPage={page}
            totalPages={totalPages}
            baseUrl="/admin/qualite"
            searchParams={{ vue: "tourinsoft", ...query }}
          />
        </>
      )}
    </div>
  )
}
