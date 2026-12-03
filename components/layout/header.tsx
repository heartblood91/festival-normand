"use client"

import { useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations, useLocale } from "next-intl"
import { Link } from "@/lib/i18n/routing"
import { Menu, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { NAV_ITEMS, CTA_HREF } from "@/lib/navigation"
import { BUTTON_SECONDARY, CONTAINER } from "@/lib/ui/classes"
import { isNavActive } from "@/lib/utils/nav"
import { MobileNav } from "@/components/layout/mobile-nav"
import { ContrastToggle } from "@/components/layout/contrast-toggle"
import { LocaleSwitcher } from "@/components/layout/locale-switcher"
import { LanternLogo } from "@/components/editorial/lantern-logo"
import { TravelBookLink } from "@/components/travel-book/travel-book-link"

const HeaderSearch = ({ autoFocus = false }: { autoFocus?: boolean }) => {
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
        autoFocus={autoFocus}
        className="text-foreground placeholder:text-ed-mute text-ev-meta w-44 min-w-0 bg-transparent py-1.5 pl-3 font-sans outline-none xl:w-56 [&::-webkit-search-cancel-button]:appearance-none"
      />
      <button
        type="submit"
        className="text-ed-bone hover:text-primary inline-flex size-9 items-center justify-center"
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="sr-only">{t("search.submit")}</span>
      </button>
    </form>
  )
}

/** lg+: the search field opens under the header bar, so the bar keeps a single row. */
const HeaderSearchToggle = () => {
  const t = useTranslations()
  const [open, setOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)

  const close = (restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) toggleRef.current?.focus()
  }

  return (
    <div
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) close(true)
      }}
      onBlur={(e) => {
        if (open && !e.currentTarget.contains(e.relatedTarget)) close(false)
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        onClick={() => (open ? close(false) : setOpen(true))}
        aria-expanded={open}
        aria-controls="header-search-panel"
        title={t("search.ariaLabel")}
        className={cn(
          "hover:text-primary inline-flex size-11 items-center justify-center transition-colors",
          open ? "text-primary" : "text-foreground"
        )}
      >
        {open ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Search className="size-5" aria-hidden="true" />
        )}
        <span className="sr-only">{t("search.ariaLabel")}</span>
      </button>
      <div
        id="header-search-panel"
        hidden={!open}
        className="border-primary/25 bg-ed-bg-deep absolute top-full right-0 mt-2.5 border p-3 shadow-lg"
      >
        {open ? <HeaderSearch autoFocus /> : null}
      </div>
    </div>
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
      {/* Tablet utility strip: contrast, language, search. From lg they sit in the main bar. */}
      <div
        data-header-utility
        className="border-primary/15 hidden border-b md:block md:h-11 lg:hidden"
      >
        <div className={cn(CONTAINER, "flex h-full items-center justify-between gap-4")}>
          <div className="flex items-center gap-6">
            <ContrastToggle />
            <LocaleSwitcher />
          </div>
          {/* The programme has its own search field. */}
          {isProgramme ? null : <HeaderSearch />}
        </div>
      </div>

      {/* Main bar — logo, nav, CTA */}
      <div
        data-header-bar
        className={cn(CONTAINER, "flex h-15 items-center justify-between gap-4 md:h-16")}
      >
        <Link href="/" className="group flex min-h-11 items-center gap-3">
          <LanternLogo className="size-7 shrink-0" />
          <span className="flex flex-col leading-none">
            <span className="text-foreground font-display group-hover:text-primary text-lg font-medium transition-colors md:text-xl">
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
          <div
            data-header-controls
            className="border-primary/25 hidden items-center gap-1 border-r pr-2 lg:flex"
          >
            <ContrastToggle compact />
            <LocaleSwitcher compact />
            {isProgramme ? null : <HeaderSearchToggle />}
          </div>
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
    </header>
  )
}

export { Header }
