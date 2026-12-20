"use client"

import { useState, type FormEvent } from "react"
import { Facebook, Instagram, Route, Search } from "lucide-react"
import { useTranslations, useLocale } from "next-intl"
import { Link, useRouter } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_SECONDARY, FIELD, ICON_BUTTON } from "@/lib/ui/classes"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { NAV_ITEMS, CTA_HREF, SOCIAL_LINKS } from "@/lib/navigation"
import { isNavActive } from "@/lib/utils/nav"
import { FestivalLogo } from "@/components/editorial/festival-logo"
import { AccessibilityButton } from "@/components/a11y/accessibility-panel"
import { LocaleSwitcher } from "@/components/layout/locale-switcher"
import { useFavorites } from "@/lib/travel-book/use-favorites"

type MobileNavProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  pathname: string
}

const MobileNav = ({ open, onOpenChange, pathname }: MobileNavProps) => {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const [query, setQuery] = useState("")
  const { ids } = useFavorites()
  const pathWithoutLocale = pathname.replace(`/${locale}`, "") || "/"
  const parcoursActive = isNavActive("/parcours", pathWithoutLocale)

  const search = (event: FormEvent) => {
    event.preventDefault()
    const value = query.trim()
    router.push(`/evenements${value ? `?search=${encodeURIComponent(value)}` : ""}`)
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        closeLabel={t("a11y.closeMenu")}
        className="bg-ed-bg-deep border-primary/25 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-sm"
        id="mobile-nav"
      >
        <SheetHeader className="border-primary/15 border-b pb-4">
          <SheetTitle className="text-foreground font-display flex items-center gap-2 text-lg">
            <FestivalLogo className="h-4 w-auto" /> {t("meta.festivalName")}
          </SheetTitle>
        </SheetHeader>

        <form
          role="search"
          aria-label={t("search.ariaLabel")}
          onSubmit={search}
          className="relative px-4 pt-4"
        >
          <Search
            className="text-ed-mute pointer-events-none absolute top-1/2 left-7 mt-2 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("editorial.searchPlaceholder")}
            aria-label={t("search.ariaLabel")}
            enterKeyHint="search"
            className={cn(
              FIELD,
              "placeholder:text-ed-mute min-h-12 pl-10 [&::-webkit-search-cancel-button]:appearance-none"
            )}
          />
        </form>

        <nav className="flex flex-col px-4 pt-2" aria-label={t("a11y.mainNav")}>
          {NAV_ITEMS.map((item) => {
            const isActive = isNavActive(item.href, pathWithoutLocale)
            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => onOpenChange(false)}
                className={cn(
                  "hover:text-primary border-primary/15 flex min-h-12 items-center border-b font-sans text-lg font-medium transition-colors",
                  isActive ? "text-primary" : "text-foreground"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                {t(`nav.${item.key}`)}
              </Link>
            )
          })}
          <Link
            href="/parcours"
            onClick={() => onOpenChange(false)}
            aria-label={t("travelBook.nav", { count: ids.length })}
            aria-current={parcoursActive ? "page" : undefined}
            className={cn(
              "hover:text-primary border-primary/15 flex min-h-12 items-center gap-3 border-b font-sans text-lg font-medium transition-colors",
              parcoursActive ? "text-primary" : "text-foreground"
            )}
          >
            <Route className="text-primary size-5 shrink-0" aria-hidden="true" />
            {t("travelBook.title")}
            {ids.length > 0 ? (
              <span
                aria-hidden="true"
                className="bg-primary text-primary-foreground min-w-6 rounded-full px-2 text-center font-mono text-sm leading-6"
              >
                {ids.length}
              </span>
            ) : null}
          </Link>
        </nav>

        <div className="mt-auto flex flex-col gap-4 p-4">
          <div className="flex items-center gap-6">
            <AccessibilityButton onBeforeOpen={() => onOpenChange(false)} />
            <LocaleSwitcher compact />
          </div>

          <Link
            href={CTA_HREF}
            onClick={() => onOpenChange(false)}
            className={cn(BUTTON_SECONDARY, "w-full")}
          >
            {t("nav.register")}
          </Link>

          <div className="flex items-center justify-center gap-3">
            <a
              href={SOCIAL_LINKS.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className={ICON_BUTTON}
              aria-label={`Facebook ${t("a11y.newTab")}`}
            >
              <Facebook className="size-5" aria-hidden="true" />
            </a>
            <a
              href={SOCIAL_LINKS.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className={ICON_BUTTON}
              aria-label={`Instagram ${t("a11y.newTab")}`}
            >
              <Instagram className="size-5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export { MobileNav }
