"use client"

import type { MouseEvent } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Globe } from "lucide-react"
import { Link, usePathname, useRouter } from "@/lib/i18n/routing"

const LocaleSwitcher = () => {
  const locale = useLocale()
  const t = useTranslations("locale")
  const pathname = usePathname()
  const router = useRouter()
  const next = locale === "fr" ? "en" : "fr"

  // Keep the filters and search of the current page (read at click time: no Suspense needed).
  const keepQuery = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!window.location.search) return
    event.preventDefault()
    router.push(`${pathname}${window.location.search}`, { locale: next })
  }

  return (
    <Link
      href={pathname}
      locale={next}
      hrefLang={next}
      lang={next}
      onClick={keepQuery}
      className="text-ed-bone hover:text-primary text-ev-label inline-flex min-h-10 items-center gap-2 font-sans font-medium transition-colors"
    >
      <Globe className="size-4" aria-hidden="true" />
      {t(next)}
    </Link>
  )
}

export { LocaleSwitcher }
