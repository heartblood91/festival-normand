import type { Metadata } from "next"
import type { Locale } from "@/lib/i18n/config"
import { getTranslations } from "next-intl/server"
import { editionDateRange, getEditionMode, tonightNight } from "@/lib/festival/edition"
import { getCurrentEdition } from "@/lib/queries/edition"
import { HomeContent } from "@/components/home/home-content"
import { localeAlternates } from "@/lib/seo/alternates"
import { ogImages } from "@/lib/seo/og-image"

export const revalidate = 300

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> => {
  const { locale } = (await params) as { locale: Locale }
  const edition = await getCurrentEdition()
  const dates = editionDateRange(edition, locale)
  const t = await getTranslations({ locale, namespace: "meta" })
  // Absolute: the layout template would repeat the brand ("… | Pierres en Lumières").
  const title = t("homeTitle", { year: edition.year })
  const description = t("homeDescription", { dates })

  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, type: "website", images: ogImages() },
    alternates: localeAlternates(locale),
  }
}

type HomePageProps = {
  params: Promise<{ locale: string }>
}

const HomePage = async ({ params }: HomePageProps) => {
  const { locale } = (await params) as { locale: Locale }
  const edition = await getCurrentEdition()
  const mode = getEditionMode(edition)
  const tonight = mode === "bilan" ? null : tonightNight(edition)

  return <HomeContent locale={locale} edition={edition} mode={mode} tonight={tonight} />
}

export default HomePage
