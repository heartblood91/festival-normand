import type { Locale } from "@/lib/i18n/config"
import { getFeaturedEvents, getLatestNews, getPartners, getHomeStats } from "@/lib/queries/homepage"
import { getEvents } from "@/lib/queries/events"
import {
  getCountdownDays,
  type Edition,
  type EditionMode,
  type FestivalNight,
} from "@/lib/festival/edition"
import { isFreshNews } from "@/lib/news/freshness"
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

type HomeContentProps = {
  locale: Locale
  edition: Edition
  mode: EditionMode
  /** Night under way during the festival, null otherwise. */
  tonight: FestivalNight | null
}

// Home page sections never list more programme events than this.
const PROGRAMME_PREVIEW = 6

/** The home page at a given moment: the site passes today's, the demo pages another one. */
export const HomeContent = async ({ locale, edition, mode, tonight }: HomeContentProps) => {
  const now = new Date()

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
