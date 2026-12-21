"use client"

import { useState } from "react"
import { Link, useRouter } from "@/lib/i18n/routing"
import { Plus, Pencil, Star, StarOff, Eye, EyeOff, Accessibility, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { BulkPricing } from "@/components/admin/events/bulk-pricing"
import { SocialBulkSearch } from "@/components/admin/events/social-bulk-search"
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
import {
  publishEvents,
  setEventsFeatured,
  setEventsPricingType,
  unpublishEvents,
  type EventActionResult,
} from "@/lib/actions/events"
import { buildListUrl, type EventListParams } from "@/lib/admin/event-list"
import type { AdminEventListItem } from "@/lib/types/admin"
import { AdminFilters, type FilterConfig } from "@/components/admin/shared/admin-filters"
import { StatusBadge } from "@/components/admin/shared/status-badge"
import { AdminSearch } from "@/components/admin/shared/admin-search"
import { SelectionBar } from "@/components/admin/shared/selection-bar"
import { AdminPagination } from "@/components/admin/shared/admin-pagination"
import { ADMIN_H1, ADMIN_LINK, ADMIN_TAG } from "@/lib/ui/classes"

type AdminEventsPageProps = {
  items: AdminEventListItem[]
  total: number
  page: number
  totalPages: number
  params: EventListParams
  missingSocial: number
}

const BASE_URL = "/admin/events"

const DEPARTMENT_LABELS: Record<string, string> = {
  CALVADOS: "Calvados",
  EURE: "Eure",
  MANCHE: "Manche",
  ORNE: "Orne",
  SEINE_MARITIME: "Seine-Maritime",
}

const DEPARTMENT_VALUES = [
  { value: "CALVADOS", label: "Calvados" },
  { value: "EURE", label: "Eure" },
  { value: "MANCHE", label: "Manche" },
  { value: "ORNE", label: "Orne" },
  { value: "SEINE_MARITIME", label: "Seine-Maritime" },
]

const CATEGORY_LABELS: Record<string, string> = {
  ILLUMINATIONS: "Illuminations",
  EXPOSITIONS: "Expositions",
  ANIMATIONS: "Animations",
  VISITES: "Visites",
}

const CATEGORY_VALUES = [
  { value: "ILLUMINATIONS", label: "Illuminations" },
  { value: "EXPOSITIONS", label: "Expositions" },
  { value: "ANIMATIONS", label: "Animations" },
  { value: "VISITES", label: "Visites" },
]

export const AdminEventsPage = ({
  items,
  total,
  page,
  totalPages,
  params,
  missingSocial,
}: AdminEventsPageProps) => {
  const router = useRouter()
  const search = params.search ?? ""
  const [isUnpublishing, setIsUnpublishing] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkAction, setBulkAction] = useState<string | null>(null)

  const listUrl = (changes: Record<string, string | number | undefined>) =>
    buildListUrl(BASE_URL, params, changes)

  const filterConfigs: FilterConfig[] = [
    {
      key: "status",
      label: "Statut",
      options: [
        { value: "published", label: "Publié" },
        { value: "draft", label: "Brouillon" },
        { value: "depublished", label: "Dépublié" },
      ],
    },
    {
      key: "department",
      label: "Département",
      options: DEPARTMENT_VALUES,
    },
    {
      key: "category",
      label: "Catégorie",
      options: CATEGORY_VALUES,
    },
    {
      key: "source",
      label: "Source",
      options: [
        { value: "tourinsoft", label: "Tourinsoft" },
        { value: "manual", label: "Saisie manuelle" },
      ],
    },
    {
      key: "featured",
      label: "À la une",
      options: [
        { value: "true", label: "Oui" },
        { value: "false", label: "Non" },
      ],
    },
    {
      key: "when",
      label: "Période",
      options: [
        { value: "upcoming", label: "À venir" },
        { value: "past", label: "Passés" },
      ],
    },
    {
      key: "todo",
      label: "À traiter",
      options: [
        { value: "missing-en", label: "Traduction anglaise manquante" },
        { value: "missing-alt", label: "Image sans texte alternatif" },
        { value: "missing-gps", label: "Coordonnées GPS manquantes" },
      ],
    },
    {
      key: "sort",
      label: "Tri",
      options: [
        { value: "date-asc", label: "Date (plus proche d'abord)" },
        { value: "date-desc", label: "Date (plus lointaine d'abord)" },
        { value: "title", label: "Titre (A → Z)" },
      ],
    },
  ]

  const currentFilterValues = Object.fromEntries(
    filterConfigs.map(({ key }) => [key, String(params[key as keyof EventListParams] ?? "")])
  )

  const handleUnpublish = async (id: string) => {
    setIsUnpublishing(id)
    const result = await unpublishEvents([id])
    setIsUnpublishing(null)

    if (result.success) {
      toast.success(result.message)
      router.refresh()
    } else {
      toast.error(result.message)
    }
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(items.map((item) => item.id)))
    } else {
      setSelectedIds(new Set())
    }
  }

  const handleToggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  const runBulk = async (name: string, action: (ids: string[]) => Promise<EventActionResult>) => {
    setBulkAction(name)
    const result = await action(Array.from(selectedIds))
    setBulkAction(null)

    if (result.success) {
      toast.success(result.message)
      setSelectedIds(new Set())
      router.refresh()
    } else {
      toast.error(result.message)
    }
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Europe/Paris",
    }).format(new Date(date))
  }

  return (
    <div className="w-full">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className={ADMIN_H1}>Événements</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {total} résultat{total !== 1 ? "s" : ""}
          </p>
        </div>
        <Button asChild className="w-full md:w-auto">
          <Link href="/admin/events/new">
            <Plus className="mr-2 h-4 w-4" />
            Nouvel événement
          </Link>
        </Button>
      </div>

      <SocialBulkSearch missing={missingSocial} />

      <AdminSearch
        value={search}
        label="Rechercher des événements"
        placeholder="Rechercher par titre, ville ou lieu…"
        onSearch={(value) => router.push(listUrl({ search: value || undefined }))}
      />

      <AdminFilters
        filters={filterConfigs}
        baseUrl={BASE_URL}
        currentValues={currentFilterValues}
      />

      {items.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-muted-foreground">
            {search || Object.keys(params).some((key) => key !== "page")
              ? "Aucun événement ne correspond à votre recherche."
              : "Aucun événement pour le moment."}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-sm" role="table">
              <thead>
                <tr className="border-b border-white/10 bg-white/5">
                  <th className="w-10 px-2 py-3 md:px-4">
                    <label className="-m-1 inline-flex size-6 cursor-pointer items-center justify-center pointer-coarse:-m-3 pointer-coarse:size-11">
                      <input
                        type="checkbox"
                        checked={selectedIds.size === items.length && items.length > 0}
                        onChange={(e) => handleSelectAll(e.target.checked)}
                        className="h-4 w-4 cursor-pointer rounded border-white/20 bg-white/5 accent-amber-500"
                        aria-label="Sélectionner tous les événements"
                      />
                    </label>
                  </th>
                  <th className="text-muted-foreground px-2 py-3 text-left font-medium md:px-4">
                    Titre
                  </th>
                  <th className="text-muted-foreground hidden px-2 py-3 text-left font-medium md:table-cell md:px-4">
                    Ville
                  </th>
                  <th className="text-muted-foreground hidden px-2 py-3 text-left font-medium md:px-4 lg:table-cell">
                    Département
                  </th>
                  <th className="text-muted-foreground hidden px-2 py-3 text-left font-medium md:table-cell md:px-4">
                    Catégorie
                  </th>
                  <th className="text-muted-foreground hidden px-2 py-3 text-left font-medium md:px-4 lg:table-cell">
                    Date
                  </th>
                  <th className="text-muted-foreground hidden px-2 py-3 text-center font-medium md:table-cell md:px-4">
                    Statut
                  </th>
                  <th className="text-muted-foreground px-2 py-3 text-right font-medium md:px-4">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((event) => (
                  <tr
                    key={event.id}
                    className={`border-b border-white/5 transition-colors ${selectedIds.has(event.id) ? "bg-white/10" : "hover:bg-white/5"}`}
                  >
                    <td className="w-10 px-2 py-3 md:px-4">
                      <label className="-m-1 inline-flex size-6 cursor-pointer items-center justify-center pointer-coarse:-m-3 pointer-coarse:size-11">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(event.id)}
                          onChange={() => handleToggleSelect(event.id)}
                          className="h-4 w-4 cursor-pointer rounded border-white/20 bg-white/5 accent-amber-500"
                          aria-label={`Sélectionner ${event.titleFr}`}
                        />
                      </label>
                    </td>
                    <td className="px-2 py-3 md:px-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/events/${event.id}/edit`}
                          className={`${ADMIN_LINK} font-medium`}
                        >
                          {event.titleFr}
                        </Link>
                        <StatusBadge
                          className="md:hidden"
                          published={event.published}
                          unpublishedAt={event.unpublishedAt}
                        />
                        {event.featured && (
                          <span className={ADMIN_TAG}>
                            <Star className="fill-primary text-primary size-3" aria-hidden="true" />
                            À la une
                          </span>
                        )}
                        {event.tourinsoftId && (
                          <span
                            className={ADMIN_TAG}
                            title={
                              event.tourinsoftUpdatedAt
                                ? `Fiche Tourinsoft mise à jour le ${formatDate(event.tourinsoftUpdatedAt)}`
                                : undefined
                            }
                          >
                            <RefreshCw className="size-3" aria-hidden="true" />
                            Tourinsoft
                          </span>
                        )}
                        {event.accessible && (
                          <span
                            className={ADMIN_TAG}
                            title="Accessible aux personnes à mobilité réduite"
                          >
                            <Accessibility className="size-3" aria-hidden="true" />
                            PMR
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="text-muted-foreground hidden px-2 py-3 md:table-cell md:px-4">
                      {event.city}
                    </td>
                    <td className="text-muted-foreground hidden px-2 py-3 md:px-4 lg:table-cell">
                      {DEPARTMENT_LABELS[event.department] || event.department}
                    </td>
                    <td className="text-muted-foreground hidden px-2 py-3 md:table-cell md:px-4">
                      {CATEGORY_LABELS[event.category] || event.category}
                    </td>
                    <td className="text-muted-foreground hidden px-2 py-3 whitespace-nowrap md:px-4 lg:table-cell">
                      {formatDate(event.dateStart)}
                    </td>
                    <td className="hidden px-2 py-3 text-center md:table-cell md:px-4">
                      <StatusBadge
                        published={event.published}
                        unpublishedAt={event.unpublishedAt}
                      />
                    </td>
                    <td className="px-2 py-3 text-right md:px-4">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          asChild
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Modifier ${event.titleFr}`}
                          title={`Modifier ${event.titleFr}`}
                        >
                          <Link href={`/admin/events/${event.id}/edit`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        {event.published && (
                          <AlertDialog>
                            <AlertDialogTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Dépublier ${event.titleFr}`}
                                  title={`Dépublier ${event.titleFr}`}
                                />
                              }
                            >
                              <EyeOff className="h-3.5 w-3.5" />
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Dépublier l&apos;événement</AlertDialogTitle>
                                <AlertDialogDescription>
                                  &quot;{event.titleFr}&quot; ne sera plus visible sur le site. Il
                                  reste dans l&apos;administration et peut être republié.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Annuler</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleUnpublish(event.id)}
                                  disabled={isUnpublishing === event.id}
                                >
                                  {isUnpublishing === event.id ? "Dépublication…" : "Dépublier"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <AdminPagination
            currentPage={page}
            totalPages={totalPages}
            baseUrl={BASE_URL}
            searchParams={Object.fromEntries(
              Object.entries(params).map(([key, value]) => [key, String(value)])
            )}
          />
        </>
      )}

      <SelectionBar count={selectedIds.size} onClear={() => setSelectedIds(new Set())}>
        <Button
          type="button"
          variant="outline"
          onClick={() => runBulk("publish", publishEvents)}
          disabled={bulkAction !== null}
        >
          <Eye className="size-4" aria-hidden="true" />
          {bulkAction === "publish" ? "Publication…" : "Publier"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => runBulk("feature", (ids) => setEventsFeatured(ids, true))}
          disabled={bulkAction !== null}
        >
          <Star className="size-4" aria-hidden="true" />
          Mettre à la une
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => runBulk("unfeature", (ids) => setEventsFeatured(ids, false))}
          disabled={bulkAction !== null}
        >
          <StarOff className="size-4" aria-hidden="true" />
          Retirer de la une
        </Button>
        <BulkPricing
          count={selectedIds.size}
          disabled={bulkAction !== null}
          onApply={(pricingType) =>
            runBulk("pricing", (ids) => setEventsPricingType(ids, pricingType))
          }
        />
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="outline" disabled={bulkAction !== null} />}>
            <EyeOff className="size-4" aria-hidden="true" />
            Dépublier
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Dépublier les événements</AlertDialogTitle>
              <AlertDialogDescription>
                Les événements publiés de la sélection ne seront plus visibles sur le site. Ils
                restent dans l&apos;administration et peuvent être republiés.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => runBulk("unpublish", unpublishEvents)}
                disabled={bulkAction !== null}
              >
                {bulkAction === "unpublish" ? "Dépublication…" : "Dépublier"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SelectionBar>
    </div>
  )
}
