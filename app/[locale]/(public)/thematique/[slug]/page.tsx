import type { Metadata } from "next"
import type { Locale } from "@/lib/i18n/config"
import { notFound } from "next/navigation"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import { getCurrentEdition } from "@/lib/queries/edition"
import { editionDateRange, getEditionMode } from "@/lib/festival/edition"
import { getThemePage } from "@/lib/queries/themes"
import { EventListCard } from "@/components/events/event-list-card"
import { MarkdownContent } from "@/components/news/markdown-content"
import { fallbackLang } from "@/lib/i18n/db"
import { Breadcrumb } from "@/components/editorial/breadcrumb"
import { PageHeader } from "@/components/editorial/page-header"
import { Section } from "@/components/editorial/section"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, BUTTON_SECONDARY, CONTAINER } from "@/lib/ui/classes"
import { ArrowRight } from "lucide-react"
import { htmlToMarkdown } from "@/lib/utils/markdown"
import { descriptionToPlainText, isHtmlDescription } from "@/lib/events/description"
import { localeAlternates } from "@/lib/seo/alternates"
import { ogImages } from "@/lib/seo/og-image"

export const revalidate = 1800
// Fail the build instead of serving 500s if a dynamic API (headers, cookies)
// sneaks into this ISR route: on-demand renders of new slugs would crash.
export const dynamic = "error"
export const dynamicParams = true

export const generateStaticParams = async (): Promise<{ locale: string; slug: string }[]> => []

type ThemePageProps = {
  params: Promise<{ locale: string; slug: string }>
}

const findTheme = async ({ params }: ThemePageProps) => {
  const { locale, slug } = (await params) as { locale: Locale; slug: string }
  const edition = await getCurrentEdition()
  return { locale, edition, theme: await getThemePage(slug, locale, edition) }
}

export const generateMetadata = async (props: ThemePageProps): Promise<Metadata> => {
  const { locale, theme } = await findTheme(props)
  if (!theme) return {}
  const description = theme.description
    ? descriptionToPlainText(theme.description).slice(0, 160)
    : undefined
  return {
    title: theme.name,
    description,
    openGraph: {
      title: `${theme.name} — Pierres en Lumières`,
      description,
      images: ogImages(theme.coverImage),
    },
    alternates: localeAlternates(locale, `/thematique/${theme.slug}`),
  }
}

// Public page of a theme shown this edition (e.g. the 2027 Millennium); other themes 404.
const ThemePage = async (props: ThemePageProps) => {
  const { locale, edition, theme } = await findTheme(props)
  if (!theme) notFound()
  setRequestLocale(locale)
  const t = await getTranslations()
  const programmeHref = `/evenements?theme=${encodeURIComponent(theme.slug)}`

  return (
    <article>
      <Breadcrumb items={[{ label: theme.name, lang: fallbackLang(theme, "name") }]} />

      {theme.coverImage ? (
        // Decorative banner: the theme name is the heading right below it.
        <div className="relative h-[32vh] min-h-56 w-full overflow-hidden md:h-[44vh]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={theme.coverImage}
            alt=""
            width={1200}
            height={630}
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover"
          />
          <div
            className="from-ed-bg-deep/50 to-ed-bg-deep absolute inset-0 bg-gradient-to-b via-transparent"
            aria-hidden="true"
          />
        </div>
      ) : null}

      <PageHeader
        kicker={t("themePage.marker")}
        title={theme.name}
        titleLang={fallbackLang(theme, "name")}
        lede={
          theme.description && !isHtmlDescription(theme.description)
            ? theme.description
                .split("\n")
                .filter((paragraph) => paragraph.trim().length > 0)
                .map((paragraph, i) => (
                  <p
                    key={i}
                    lang={fallbackLang(theme, "description")}
                    className={cn("break-words", i > 0 && "mt-4")}
                  >
                    {paragraph}
                  </p>
                ))
            : undefined
        }
      >
        {theme.description && isHtmlDescription(theme.description) ? (
          // Same rendering as rich-text event descriptions, pages and news.
          <div className="max-w-[65ch]">
            <MarkdownContent
              content={htmlToMarkdown(theme.description)}
              lang={fallbackLang(theme, "description")}
            />
          </div>
        ) : null}
      </PageHeader>

      {theme.events.length > 0 ? (
        <Section
          id="theme-events"
          title={t("themePage.eventsTitle")}
          lede={t("themePage.eventsMarker", { count: theme.eventCount })}
          className="mt-4 mb-16 md:mt-6"
          action={
            theme.eventCount > theme.events.length ? (
              <Link href={programmeHref} className={BUTTON_QUIET}>
                {t("themePage.viewAll", { count: theme.eventCount })}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            ) : null
          }
        >
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {theme.events.map((event, index) => (
              <EventListCard key={event.id} event={event} priority={index < 3} className="h-full" />
            ))}
          </div>
        </Section>
      ) : (
        // No event of the edition yet: say so, say when, and lead to the programme.
        <div className={cn(CONTAINER, "pb-16")}>
          <p className="text-ed-bone text-ev-body max-w-[65ch]">
            {getEditionMode(edition) === "upcoming"
              ? t("themePage.emptyUpcoming", { dates: editionDateRange(edition, locale) })
              : t("themePage.empty")}
          </p>
          <Link href="/evenements" className={cn(BUTTON_SECONDARY, "mt-6")}>
            {t("themePage.browse")}
          </Link>
        </div>
      )}
    </article>
  )
}

export default ThemePage
