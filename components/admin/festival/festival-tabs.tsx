"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"

const TABS = [
  { path: "", labelKey: "edition" },
  { path: "/inscriptions", labelKey: "registrations" },
  { path: "/reglages", labelKey: "site" },
] as const

/** Link tabs: each section keeps its own URL, so it can be bookmarked and shared. */
export const FestivalTabs = () => {
  const pathname = usePathname()
  const locale = useLocale()
  const t = useTranslations("admin.festival")
  const base = `/${locale}/admin/festival`

  return (
    <nav aria-label={t("tabs")} className="border-b border-white/10">
      <ul className="-mb-px flex gap-1 overflow-x-auto">
        {TABS.map((tab) => {
          const active = pathname === base + tab.path
          return (
            <li key={tab.path} className="shrink-0">
              <Link
                href={base + tab.path}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center border-b-2 px-3 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none focus-visible:ring-inset",
                  active
                    ? "text-foreground border-amber-500 font-medium"
                    : "text-ed-bone hover:text-foreground border-transparent"
                )}
              >
                {t(tab.labelKey)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
