"use client"

import { useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations, useLocale } from "next-intl"
import { Link } from "@/lib/i18n/routing"
import { Menu, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { NAV_ITEMS, CTA_HREF } from "@/lib/navigation"
import { BUTTON_SECONDARY, CONTAINER } from "@/lib/ui/classes"
import { isNavActive } from "@/lib/utils/nav"
import { MobileNav } from "@/components/layout/mobile-nav"
import { AccessibilityButton, AccessibilityPanel } from "@/components/a11y/accessibility-panel"
import { LocaleSwitcher } from "@/components/layout/locale-switcher"
import { FestivalLogo } from "@/components/editorial/festival-logo"
import { TravelBookLink } from "@/components/travel-book/travel-book-link"

const HeaderSearch = () => {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const [value, setValue] = useState("")

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const query = value.trim()
    router.push(`/${locale}/evenements${query ? `?search=${encodeURIComponent(query)}` : ""}`)
  }

  return (
    <form
      onSubmit={submit}
      role="search"
      aria-label={t("search.ariaLabel")}
      className="border-primary/60 has-[input:focus-visible]:outline-primary flex items-center border has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2"
    >
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t("editorial.searchPlaceholder")}
        aria-label={t("search.ariaLabel")}
        className="text-foreground placeholder:text-ed-mute text-ev-meta w-44 min-w-0 bg-transparent py-1.5 pl-3 font-sans outline-none xl:w-56 [&::-webkit-search-cancel-button]:appearance-none"
      />
      <button
        type="submit"
        className="text-ed-bone hover:text-primary relative inline-flex size-9 items-center justify-center after:absolute after:-inset-1 after:content-['']"
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="sr-only">{t("search.submit")}</span>
      </button>
    </form>
  )
}

type HeaderProps = {
  /** Edition kicker under the logo, e.g. "18ᵉ édition · 21 — 23 mai 2027" */
  kicker: string
}

const Header = ({ kicker }: HeaderProps) => {
  const pathname = usePathname()
  const t = useTranslations()
  const [mobileOpen, setMobileOpen] = useState(false)
  const localePrefix = pathname.split("/")[1]
  const isHome = /^\/[a-z]{2}\/?$/.test(pathname)
  const isProgramme = /^\/[a-z]{2}\/evenements\/?$/.test(pathname)

  return (
    <header
      data-site-header
      className="border-primary/25 bg-ed-bg-deep/85 sticky z-50 w-full border-b backdrop-blur-xl print:hidden"
    >
      {/* Utility strip: accessibility, language, search. It scrolls away; the main bar stays. */}
      <div data-header-utility className="border-primary/15 @container h-11 border-b">
        <div className={cn(CONTAINER, "flex h-full items-center justify-between gap-4")}>
          {/* A 320px phone at 150 % keeps both labels on one line by dropping their icons. */}
          <div className="flex items-center gap-6 @max-[14rem]:[&_svg]:hidden">
            <AccessibilityButton />
            <LocaleSwitcher compact />
          </div>
          {/* The programme has its own search field; on phones the menu has one. */}
          {isProgramme ? null : (
            <div className="hidden md:block">
              <HeaderSearch />
            </div>
          )}
        </div>
      </div>

      {/* Main bar — logo, nav, parcours, CTA. A size container: its rem-based queries follow the
          chosen text size, so a phone at 150 % drops the emblem before the name runs onto 3 lines. */}
      <div
        data-header-bar
        className={cn(
          CONTAINER,
          "@container flex min-h-15 items-center justify-between gap-4 md:min-h-16"
        )}
      >
        <Link href="/" className="group flex min-h-11 items-center gap-3">
          <FestivalLogo className="h-5 w-auto shrink-0 md:h-6 @max-2xs:hidden" />
          <span className="flex flex-col leading-none">
            <span className="text-foreground font-display group-hover:text-primary text-lg font-medium transition-colors md:text-xl @max-[12rem]:text-sm">
              {t("meta.festivalName")}
              <span className="sr-only"> — {t("a11y.backToHome")}</span>
            </span>
            {/* The home hero already gives the edition and its dates. */}
            {isHome ? null : (
              <span
                className="text-ed-mute text-ev-label mt-1 hidden font-sans sm:block"
                aria-hidden="true"
              >
                {kicker}
              </span>
            )}
          </span>
        </Link>

        <nav className="hidden items-center gap-6 xl:flex" aria-label={t("a11y.mainNav")}>
          {NAV_ITEMS.map((item) => {
            const pathWithoutLocale = pathname.replace(`/${localePrefix}`, "") || "/"
            const isActive = isNavActive(item.href, pathWithoutLocale)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "hover:text-primary text-ev-button inline-flex min-h-11 items-center font-sans font-medium transition-colors",
                  isActive
                    ? "text-foreground decoration-primary underline decoration-2 underline-offset-8"
                    : "text-ed-bone"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                {t(`nav.${item.key}`)}
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-2">
          <TravelBookLink active={/^\/[a-z]{2}\/parcours(\/|$)/.test(pathname)} />
          <Link href={CTA_HREF} className={cn(BUTTON_SECONDARY, "hidden xl:inline-flex")}>
            {t("nav.register")}
          </Link>

          <button
            type="button"
            className="text-foreground hover:text-primary inline-flex size-11 items-center justify-center transition-colors xl:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label={t("a11y.openMenu")}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} pathname={pathname} />
      <AccessibilityPanel />
    </header>
  )
}

export { Header }
