import { ChevronLeft, ChevronRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { ADMIN_FOCUS } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

type AdminPaginationProps = {
  currentPage: number
  totalPages: number
  baseUrl: string
  searchParams: Record<string, string>
}

const PAGE_CELL =
  "inline-flex size-9 items-center justify-center rounded-lg border text-sm tabular-nums pointer-coarse:size-11"
const PAGE_LINK = cn(
  PAGE_CELL,
  ADMIN_FOCUS,
  "text-muted-foreground hover:text-foreground border-white/15 transition-colors hover:bg-white/10"
)

/** Page numbers to show, `null` where some are skipped. */
const pageNumbers = (current: number, total: number): (number | null)[] => {
  const visible = 5
  const start = Math.max(1, Math.min(current - Math.floor(visible / 2), total - visible + 1))
  const end = Math.min(total, start + visible - 1)
  const pages: (number | null)[] = []
  if (start > 1) pages.push(1)
  if (start > 2) pages.push(null)
  for (let page = start; page <= end; page++) pages.push(page)
  if (end < total - 1) pages.push(null)
  if (end < total) pages.push(total)
  return pages
}

export const AdminPagination = ({
  currentPage,
  totalPages,
  baseUrl,
  searchParams,
}: AdminPaginationProps) => {
  if (totalPages <= 1) return null

  const pageUrl = (page: number) => {
    const params = new URLSearchParams(Object.entries(searchParams).filter(([, value]) => value))
    params.set("page", String(page))
    return `${baseUrl}?${params}`
  }

  const step = (page: number, label: string, Icon: typeof ChevronLeft) =>
    page < 1 || page > totalPages ? null : (
      <li>
        <Link href={pageUrl(page)} className={PAGE_LINK} aria-label={label}>
          <Icon className="size-4" aria-hidden="true" />
        </Link>
      </li>
    )

  return (
    <nav aria-label="Pages de résultats" className="mt-8">
      <ul className="flex flex-wrap items-center justify-center gap-2">
        {step(currentPage - 1, "Page précédente", ChevronLeft)}
        {pageNumbers(currentPage, totalPages).map((page, index) => (
          <li key={page ?? `gap-${index}`}>
            {page === null ? (
              <span className="text-muted-foreground px-1">…</span>
            ) : page === currentPage ? (
              <span
                aria-current="page"
                className={cn(PAGE_CELL, "text-foreground border-amber-500 font-medium")}
              >
                <span className="sr-only">Page </span>
                {page}
              </span>
            ) : (
              <Link href={pageUrl(page)} className={PAGE_LINK} aria-label={`Page ${page}`}>
                {page}
              </Link>
            )}
          </li>
        ))}
        {step(currentPage + 1, "Page suivante", ChevronRight)}
      </ul>
    </nav>
  )
}
