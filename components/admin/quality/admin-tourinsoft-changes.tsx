"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Check, ChevronLeft, ChevronRight, UserCheck } from "lucide-react"
import { Link, useRouter } from "@/lib/i18n/routing"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { ChangeDiff } from "@/components/admin/tourinsoft/change-diff"
import {
  resolveTourinsoftChangesAction,
  type TourinsoftChangesOverview,
} from "@/lib/actions/tourinsoft-changes"
import { DEPARTMENTS, departmentByEnum } from "@/lib/festival/departments"
import type { ChangeDecision } from "@/lib/tourinsoft/changes"
import { changeFieldLabel } from "@/lib/tourinsoft/change-display"
import { TRACKED_FIELDS } from "@/lib/tourinsoft/tracked-fields"
import { cn } from "@/lib/utils"

type ChangesQuery = { champ?: string; departement?: string }

type AdminTourinsoftChangesProps = {
  overview: TourinsoftChangesOverview
  query: ChangesQuery
  tabs: React.ReactNode
}

const SELECT_CLASS =
  "mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"

const LINK_BUTTON_CLASS =
  "inline-flex min-h-11 items-center gap-1 rounded-lg border border-white/10 px-3 text-sm text-white hover:border-white/30 focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"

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
export const AdminTourinsoftChanges = ({ overview, query, tabs }: AdminTourinsoftChangesProps) => {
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
        <h1 className="font-serif text-2xl font-bold text-amber-500">Qualité des fiches</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {plural(total, "modification")} Tourinsoft en attente sur {plural(eventCount, "fiche")}
        </p>
        <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
          Tourinsoft a changé ces champs sur des fiches où un éditeur est déjà intervenu. La
          synchronisation garde la version en ligne tant que personne n&apos;a choisi. Accepter met
          la valeur Tourinsoft en ligne ; garder conserve la version actuelle. Dans les deux cas, le
          prochain changement Tourinsoft vous sera aussi proposé.
        </p>
      </div>

      {tabs}

      <form
        onSubmit={filter}
        aria-label="Filtres"
        className="grid gap-4 rounded-xl border border-white/10 bg-white/5 p-4 md:grid-cols-3 md:items-end"
      >
        <div>
          <Label htmlFor="changes-field" className="text-muted-foreground">
            Champ
          </Label>
          <select
            id="changes-field"
            name="champ"
            defaultValue={query.champ ?? ""}
            className={SELECT_CLASS}
          >
            <option value="" className="bg-background">
              Tous les champs
            </option>
            {TRACKED_FIELDS.filter((field) => fieldTotals[field] || field === query.champ).map(
              (field) => (
                <option key={field} value={field} className="bg-background">
                  {changeFieldLabel(field)} ({fieldTotals[field] ?? 0})
                </option>
              )
            )}
          </select>
        </div>
        <div>
          <Label htmlFor="changes-department" className="text-muted-foreground">
            Département
          </Label>
          <select
            id="changes-department"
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

      {changes.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-muted-foreground">
            {page > 1 ? (
              <Link href={hrefFor(query)} className="text-amber-300 underline">
                Revenir à la première page
              </Link>
            ) : (
              "Aucune modification Tourinsoft en attente."
            )}
          </p>
        </div>
      ) : (
        <>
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
                onClick={() => resolve(chosen, "accept")}
              >
                <Check className="mr-2 size-4" aria-hidden="true" />
                Accepter les versions Tourinsoft{chosen.length ? ` (${chosen.length})` : ""}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-11"
                disabled={busy || chosen.length === 0}
                onClick={() => resolve(chosen, "keep")}
              >
                <UserCheck className="mr-2 size-4" aria-hidden="true" />
                Garder les versions de l&apos;éditeur{chosen.length ? ` (${chosen.length})` : ""}
              </Button>
            </div>
          </div>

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
                      className="mt-0.5 size-5 accent-amber-500"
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
                          className="text-amber-300 underline decoration-amber-300/40 underline-offset-4 hover:decoration-amber-300 focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"
                        >
                          {change.event.titleFr}
                        </Link>
                        <span className="text-muted-foreground font-normal">
                          {change.event.city ? ` · ${change.event.city}` : ""}
                          {dept ? ` (${dept.code})` : ""}
                        </span>
                        {!change.event.published && (
                          <span className="ml-2 rounded-full border border-white/15 px-2 py-0.5 text-xs font-normal text-white/70">
                            Brouillon
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-violet-200">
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
                        Accepter
                        <span className="sr-only">
                          {" "}
                          la version Tourinsoft : {label} ({change.event.titleFr})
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
                        Garder la version de l&apos;éditeur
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
