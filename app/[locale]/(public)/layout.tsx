import { hasLocale } from "next-intl"
import { setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import { SkipNav } from "@/components/layout/skip-nav"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { SkinSlot } from "@/components/skins"
import { editionDateRange, editionKicker, getEditionMode } from "@/lib/festival/edition"
import { getCurrentEdition } from "@/lib/queries/edition"
import { getActiveSkin } from "@/lib/queries/skin"
import { locales } from "@/lib/i18n/config"

type PublicLayoutProps = {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

const PublicLayout = async ({ children, params }: PublicLayoutProps) => {
  const { locale } = await params
  // Renders in parallel with the [locale] layout, so it cannot rely on its check: a probe
  // such as /apple-touch-icon.png arrives here with "apple-touch-icon.png" as the locale.
  if (!hasLocale(locales, locale)) notFound()
  // Layouts render in parallel with pages: each one must seed the request locale,
  // otherwise next-intl falls back to headers() and breaks on-demand ISR.
  setRequestLocale(locale)
  const edition = await getCurrentEdition()
  const mode = getEditionMode(edition)
  const skin = await getActiveSkin(edition.year)

  return (
    <div
      className="editorial bg-background text-foreground flex min-h-dvh flex-col font-sans"
      data-skin={skin?.key}
      data-public-layout
    >
      <SkipNav />
      <SkinSlot skin={skin} slot="beforeHeader" locale={locale} />
      <Header kicker={editionKicker(edition, mode, locale)} />
      <SkinSlot skin={skin} slot="afterHeader" locale={locale} />
      {/* tabIndex lets the skip link move focus, not only the scroll position */}
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <SkinSlot skin={skin} slot="beforeFooter" locale={locale} />
      <Footer editionDates={editionDateRange(edition, locale)} />
    </div>
  )
}

export default PublicLayout
