import { SkipNav } from "@/components/layout/skip-nav"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { SkinSlot } from "@/components/skins"
import {
  editionDateRange,
  editionKicker,
  type Edition,
  type EditionMode,
} from "@/lib/festival/edition"
import { getActiveSkin } from "@/lib/queries/skin"
import type { Locale } from "@/lib/i18n/config"

type PublicShellProps = {
  children: React.ReactNode
  locale: Locale
  edition: Edition
  mode: EditionMode
}

/** Header, footer and skin around every public page. */
export const PublicShell = async ({ children, locale, edition, mode }: PublicShellProps) => {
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
