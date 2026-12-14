import type { Metadata } from "next"
import type { Locale } from "@/lib/i18n/config"
import { getTranslations } from "next-intl/server"
import { getFeaturedEvents, getLatestNews, getPartners, getHomeStats } from "@/lib/queries/homepage"
import { getEvents } from "@/lib/queries/events"
import {
  editionDateRange,
  getEditionMode,
  getCountdownDays,
  tonightNight,
} from "@/lib/festival/edition"
import { isFreshNews } from "@/lib/news/freshness"
import { getCurrentEdition } from "@/lib/queries/edition"
import { getHomeThemes } from "@/lib/queries/themes"
import { getGalleryPhotos, getGalleryYears } from "@/lib/queries/gallery"
import { getPassSettings } from "@/lib/queries/site-settings"
import { Hero } from "@/components/home/editorial/hero"
import { ProgrammeSection } from "@/components/home/editorial/programme-section"
import { NewsSection } from "@/components/home/editorial/news-section"
import { NormandySection } from "@/components/home/editorial/normandy-section"
import { HomeTravelBook } from "@/components/home/editorial/home-travel-book"
import { Partners } from "@/components/home/editorial/partners"
import { PastRevive } from "@/components/home/editorial/past-revive"
import { GalleryStrip } from "@/components/home/editorial/gallery-strip"
import { PassBanner } from "@/components/pass-patrimoine/pass-banner"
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

// Home page sections never list more programme events than this.
const PROGRAMME_PREVIEW = 6

const HomePage = async ({ params }: HomePageProps) => {
  const { locale } = (await params) as { locale: Locale }
  const edition = await getCurrentEdition()
  const mode = getEditionMode(edition)
  const now = new Date()
  const tonight = mode === "bilan" ? null : tonightNight(edition, now)

  const [featured, programme, news, partners, stats, themes, galleryYears, passSettings] =
    await Promise.all([
      getFeaturedEvents(locale, edition),
      getEvents({ edition: "current" }, locale),
      getLatestNews(locale),
      getPartners(locale),
      getHomeStats(edition),
      getHomeThemes(locale, edition),
      getGalleryYears(),
      getPassSettings(),
    ])
  // After the festival, its own photos.
  const galleryYear = mode === "bilan" ? galleryYears.find((year) => year === edition.year) : null
  const galleryPhotos = galleryYear ? await getGalleryPhotos(galleryYear, locale, 8) : []
  const freshNews = news.filter((item) => isFreshNews(item.publishedAt, now))
  // Featured events first, then the rest of the programme in date order.
  const programmeEvents = [...featured, ...programme.events]
    .filter((event, index, all) => all.findIndex((other) => other.id === event.id) === index)
    .slice(0, PROGRAMME_PREVIEW)

  const hero = (
    <>
      <Hero
        edition={edition}
        mode={mode}
        countdownDays={getCountdownDays(edition, now)}
        tonight={tonight}
      />
      <PassBanner page="home" settings={passSettings} locale={locale} />
    </>
  )

  if (mode === "bilan") {
    return (
      <>
        {hero}
        <HomeTravelBook />
        <PastRevive year={edition.year} hasGallery={galleryPhotos.length > 0} />
        {galleryYear ? (
          <GalleryStrip
            year={galleryYear}
            latest={galleryYear === galleryYears[0]}
            photos={galleryPhotos}
          />
        ) : null}
        <NewsSection news={freshNews} mode={mode} />
        <NormandySection byDepartment={stats.byDepartment} />
        <Partners partners={partners} />
      </>
    )
  }

  return (
    <>
      {hero}
      <HomeTravelBook />
      <ProgrammeSection
        nights={edition.nights}
        byNight={stats.byNight}
        events={programmeEvents}
        total={programme.total}
        tonightCode={tonight?.code}
        themes={themes}
        year={edition.year}
        showPass={passSettings.passEnabled}
      />
      <NewsSection news={freshNews} mode={mode} />
      <NormandySection byDepartment={stats.byDepartment} />
      <Partners partners={partners} />
    </>
  )
}

export default HomePage
