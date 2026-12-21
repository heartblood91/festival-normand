"use client"

import { useState } from "react"
import { Link, useRouter } from "@/lib/i18n/routing"
import { Plus, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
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
import { deleteNews, bulkDeleteNews } from "@/lib/actions/news"
import type { AdminNewsListItem } from "@/lib/types/admin"
import { AdminFilters, type FilterConfig } from "@/components/admin/shared/admin-filters"
import { StatusBadge } from "@/components/admin/shared/status-badge"
import { AdminSearch } from "@/components/admin/shared/admin-search"
import { SelectionBar } from "@/components/admin/shared/selection-bar"
import { AdminPagination } from "@/components/admin/shared/admin-pagination"
import { ADMIN_H1, ADMIN_LINK } from "@/lib/ui/classes"

type AdminNewsPageProps = {
  items: AdminNewsListItem[]
  total: number
  page: number
  totalPages: number
  search?: string
  status?: string
}

export const AdminNewsPage = ({
  items,
  total,
  page,
  totalPages,
  search = "",
  status = "all",
}: AdminNewsPageProps) => {
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

  const handleSearch = (value: string) => {
    const params = new URLSearchParams()
    if (value) params.set("search", value)
    if (status && status !== "all") params.set("status", status)
    router.push(`/admin/news${params.toString() ? `?${params}` : ""}`)
  }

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
  ]

  const currentFilterValues = {
    status: status || "all",
  }

  const handleDelete = async (id: string) => {
    setIsDeleting(id)
    const result = await deleteNews(id)
    setIsDeleting(null)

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

  const handleBulkDelete = async () => {
    setIsBulkDeleting(true)
    const result = await bulkDeleteNews(Array.from(selectedIds))
    setIsBulkDeleting(false)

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
          <h1 className={ADMIN_H1}>Actualités</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {total} article{total !== 1 ? "s" : ""}
          </p>
        </div>
        <Button asChild className="w-full md:w-auto">
          <Link href="/admin/news/new">
            <Plus className="mr-2 h-4 w-4" />
            Nouvel article
          </Link>
        </Button>
      </div>

      <AdminSearch
        value={search}
        label="Rechercher des articles"
        placeholder="Rechercher par titre…"
        onSearch={handleSearch}
      />

      <AdminFilters
        filters={filterConfigs}
        baseUrl="/admin/news"
        currentValues={currentFilterValues}
      />

      {items.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-muted-foreground">
            {search || status !== "all"
              ? "Aucun article ne correspond à votre recherche."
              : "Aucun article pour le moment."}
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
                        aria-label="Sélectionner tous les articles"
                      />
                    </label>
                  </th>
                  <th className="text-muted-foreground px-2 py-3 text-left font-medium md:px-4">
                    Titre
                  </th>
                  <th className="text-muted-foreground hidden px-2 py-3 text-left font-medium md:table-cell md:px-4">
                    Date de publication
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
                {items.map((article) => (
                  <tr
                    key={article.id}
                    className={`border-b border-white/5 transition-colors ${selectedIds.has(article.id) ? "bg-white/10" : "hover:bg-white/5"}`}
                  >
                    <td className="w-10 px-2 py-3 md:px-4">
                      <label className="-m-1 inline-flex size-6 cursor-pointer items-center justify-center pointer-coarse:-m-3 pointer-coarse:size-11">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(article.id)}
                          onChange={() => handleToggleSelect(article.id)}
                          className="h-4 w-4 cursor-pointer rounded border-white/20 bg-white/5 accent-amber-500"
                          aria-label={`Sélectionner ${article.titleFr}`}
                        />
                      </label>
                    </td>
                    <td className="px-2 py-3 md:px-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/news/${article.id}/edit`}
                          className={`${ADMIN_LINK} font-medium`}
                        >
                          {article.titleFr}
                        </Link>
                        <StatusBadge
                          className="md:hidden"
                          published={article.published}
                          unpublishedAt={article.unpublishedAt}
                        />
                      </div>
                      {article.excerptFr && (
                        <p className="text-muted-foreground mt-0.5 line-clamp-1 text-xs">
                          {article.excerptFr}
                        </p>
                      )}
                    </td>
                    <td className="text-muted-foreground hidden px-2 py-3 md:table-cell md:px-4">
                      {article.publishedAt ? formatDate(article.publishedAt) : "—"}
                    </td>
                    <td className="hidden px-2 py-3 text-center md:table-cell md:px-4">
                      <StatusBadge
                        published={article.published}
                        unpublishedAt={article.unpublishedAt}
                      />
                    </td>
                    <td className="px-2 py-3 text-right md:px-4">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          asChild
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Modifier ${article.titleFr}`}
                          title={`Modifier ${article.titleFr}`}
                        >
                          <Link href={`/admin/news/${article.id}/edit`}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-red-400 hover:text-red-300"
                                aria-label={`Supprimer ${article.titleFr}`}
                                title={`Supprimer ${article.titleFr}`}
                              />
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Supprimer l&apos;article</AlertDialogTitle>
                              <AlertDialogDescription>
                                Êtes-vous sûr de vouloir supprimer &quot;{article.titleFr}&quot; ?
                                Cette action est irréversible.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Annuler</AlertDialogCancel>
                              <AlertDialogAction
                                variant="destructive"
                                onClick={() => handleDelete(article.id)}
                                disabled={isDeleting === article.id}
                              >
                                {isDeleting === article.id ? "Suppression…" : "Supprimer"}
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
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
            baseUrl="/admin/news"
            searchParams={{
              search: search || "",
              status: status || "",
            }}
          />
        </>
      )}

      <SelectionBar count={selectedIds.size} onClear={() => setSelectedIds(new Set())}>
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="destructive" disabled={isBulkDeleting} />}>
            <Trash2 className="size-4" aria-hidden="true" />
            Supprimer
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Supprimer les articles</AlertDialogTitle>
              <AlertDialogDescription>
                Êtes-vous sûr de vouloir supprimer {selectedIds.size} article
                {selectedIds.size > 1 ? "s" : ""} ? Cette action est irréversible.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={handleBulkDelete}
                disabled={isBulkDeleting}
              >
                {isBulkDeleting ? "Suppression…" : "Supprimer"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SelectionBar>
    </div>
  )
}
