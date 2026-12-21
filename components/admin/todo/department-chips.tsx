"use client"

import Link from "next/link"
import { useLocale } from "next-intl"
import { TODO_DEPARTMENT_COOKIE } from "@/lib/admin/todo-filter"
import { ADMIN_CHIP, ADMIN_CHIP_SELECTED } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

const remember = (value: string) => {
  document.cookie = `${TODO_DEPARTMENT_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`
}

type DepartmentChipsProps = {
  departments: { code: string; name: string }[]
  /** Selected department code, or null for all of them. */
  selected: string | null
}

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
            className={cn(ADMIN_CHIP, current && ADMIN_CHIP_SELECTED)}
          >
            {option.name}
          </Link>
        )
      })}
    </nav>
  )
}
