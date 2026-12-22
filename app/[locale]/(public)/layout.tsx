import { hasLocale } from "next-intl"
import { setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import { PublicShell } from "@/components/layout/public-shell"
import { getEditionMode } from "@/lib/festival/edition"
import { getCurrentEdition } from "@/lib/queries/edition"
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

  return (
    <PublicShell locale={locale} edition={edition} mode={mode}>
      {children}
    </PublicShell>
  )
}

export default PublicLayout
