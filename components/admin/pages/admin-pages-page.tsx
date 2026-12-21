"use client"

import { Link } from "@/lib/i18n/routing"
import { Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { AdminPageListItem } from "@/lib/actions/pages"
import { ADMIN_H1, ADMIN_LINK } from "@/lib/ui/classes"

type AdminPagesPageProps = {
  pages: AdminPageListItem[]
}

export const AdminPagesPage = ({ pages }: AdminPagesPageProps) => {
  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Paris",
    }).format(new Date(date))
  }

  return (
    <div className="w-full">
      <div className="mb-6 flex flex-col gap-2">
        <h1 className={ADMIN_H1}>Pages</h1>
        <p className="text-muted-foreground text-sm">
          {pages.length} page{pages.length !== 1 ? "s" : ""}
        </p>
        <p className="text-muted-foreground text-sm">
          La liste des pages est fixe : vous modifiez leur titre et leur contenu.
        </p>
      </div>

      {pages.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-muted-foreground">Aucune page pour le moment.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-sm" role="table">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                <th className="text-muted-foreground px-4 py-3 text-left font-medium">Titre</th>
                <th className="text-muted-foreground hidden px-4 py-3 text-left font-medium md:table-cell">
                  Adresse
                </th>
                <th className="text-muted-foreground hidden px-4 py-3 text-left font-medium md:table-cell">
                  Dernière modification
                </th>
                <th className="text-muted-foreground px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pages.map((page) => {
                return (
                  <tr
                    key={page.id}
                    className="border-b border-white/5 transition-colors hover:bg-white/5"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/pages/${page.id}/edit`}
                        className={`${ADMIN_LINK} font-medium`}
                      >
                        {page.titleFr}
                      </Link>
                    </td>
                    <td className="text-muted-foreground hidden px-4 py-3 md:table-cell">
                      /{page.slug}
                    </td>
                    <td className="text-muted-foreground hidden px-4 py-3 md:table-cell">
                      {formatDate(page.updatedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        asChild
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Modifier ${page.titleFr}`}
                      >
                        <Link href={`/admin/pages/${page.id}/edit`}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
