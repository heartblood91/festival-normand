"use client"

import Link from "next/link"
import { useLocale } from "next-intl"
import { TODO_DEPARTMENT_COOKIE } from "@/lib/admin/todo-filter"
import { cn } from "@/lib/utils"

const remember = (value: string) => {
  document.cookie = `${TODO_DEPARTMENT_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`
}

type DepartmentChipsProps = {
  departments: { code: string; name: string }[]
  /** Selected department code, or null for all of them. */
  selected: string | null
}

const CHIP =
  "inline-flex min-h-11 items-center rounded-full border px-4 text-sm focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none"

export const DepartmentChips = ({ departments, selected }: DepartmentChipsProps) => {
  const locale = useLocale()
  const options = [{ code: "tous", name: "Tous" }, ...departments]
  return (
    <nav aria-label="Département" className="flex flex-wrap gap-2">
      {options.map((option) => {
        const current = option.code === (selected ?? "tous")
        return (
          <Link
            key={option.code}
            href={`/${locale}/admin?departement=${option.code}`}
            aria-current={current ? "true" : undefined}
            onClick={() => remember(option.code)}
            className={cn(
              CHIP,
              current
                ? "border-amber-500 bg-amber-500/15 text-amber-300"
                : "text-muted-foreground hover:text-foreground border-white/15"
            )}
          >
            {option.name}
          </Link>
        )
      })}
    </nav>
  )
}
