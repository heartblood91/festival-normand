"use client"

import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { Link } from "@/lib/i18n/routing"
import { BUTTON_QUIET } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"
import { ChevronLeft, ChevronRight } from "lucide-react"

type PaginationProps = {
  currentPage: number
  totalPages: number
}

const NUMBER_CLASS =
  "text-ed-bone hover:text-primary text-ev-button inline-flex size-11 items-center justify-center font-sans font-medium tabular-nums transition-colors"

const Pagination = ({ currentPage, totalPages }: PaginationProps) => {
  const t = useTranslations("pagination")
  const searchParams = useSearchParams()

  if (totalPages <= 1) return null

  const buildHref = (page: number): string => {
    const params = new URLSearchParams(searchParams.toString())
    if (page > 1) {
      params.set("page", String(page))
    } else {
      params.delete("page")
    }
    const qs = params.toString()
    return `/evenements${qs ? `?${qs}` : ""}`
  }

  const pages = generatePageNumbers(currentPage, totalPages)

  return (
    <nav aria-label={t("label")} className="flex justify-center">
      <ul className="flex flex-wrap items-center gap-1">
        {currentPage > 1 ? (
          <li>
            <Link href={buildHref(currentPage - 1)} className={BUTTON_QUIET}>
              <ChevronLeft className="size-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{t("previous")}</span>
            </Link>
          </li>
        ) : null}

        {pages.map((p, i) =>
          p === "..." ? (
            <li key={`ellipsis-${i}`} aria-hidden="true" className={NUMBER_CLASS}>
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={buildHref(p)}
                className={cn(
                  NUMBER_CLASS,
                  p === currentPage &&
                    "text-foreground decoration-primary underline decoration-2 underline-offset-8"
                )}
                aria-label={t("page", { page: p })}
                aria-current={p === currentPage ? "page" : undefined}
              >
                {p}
              </Link>
            </li>
          )
        )}

        {currentPage < totalPages ? (
          <li>
            <Link href={buildHref(currentPage + 1)} className={BUTTON_QUIET}>
              <span className="sr-only sm:not-sr-only">{t("next")}</span>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </li>
        ) : null}
      </ul>
    </nav>
  )
}

const generatePageNumbers = (current: number, total: number): (number | "...")[] => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const pages: (number | "...")[] = [1]

  if (current > 3) pages.push("...")

  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)

  for (let i = start; i <= end; i++) {
    pages.push(i)
  }

  if (current < total - 2) pages.push("...")

  pages.push(total)

  return pages
}

export { Pagination, generatePageNumbers }
