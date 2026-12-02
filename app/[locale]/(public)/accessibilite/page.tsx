import type { Metadata } from "next"
import type { Locale } from "@/lib/i18n/config"
import { accessibilityDeclaration } from "@/lib/accessibility/declaration"
import { getTranslations } from "next-intl/server"
import { ClassicPage } from "@/components/editorial/classic-page"
import { localeAlternates } from "@/lib/seo/alternates"
import { ogImages } from "@/lib/seo/og-image"

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> => {
  const { locale } = (await params) as { locale: Locale }
  const { title } = accessibilityDeclaration(locale)
  const t = await getTranslations({ locale })
  const description = t("meta.accessibilityDescription")

  return {
    title,
    description,
    openGraph: {
      title: `${title} — Pierres en Lumières`,
      description,
      images: ogImages(),
    },
    alternates: localeAlternates(locale, `/accessibilite`),
  }
}

type AccessibilitePageProps = {
  params: Promise<{ locale: string }>
}

// Generated from lib/accessibility/declaration.ts, not from the CMS page of the same
// slug: the statement must match the tests actually run on the site.
const AccessibilitePage = async ({ params }: AccessibilitePageProps) => {
  const { locale } = (await params) as { locale: Locale }
  const { title, content } = accessibilityDeclaration(locale)

  return <ClassicPage title={title} content={content} />
}

export default AccessibilitePage
