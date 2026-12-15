import type { Metadata } from "next"
import type { Locale } from "@/lib/i18n/config"
import { Suspense } from "react"
import {
  countEditionEvents,
  getEvents,
  getFilterCounts,
  getAllFilteredEventsForMap,
  getProgrammeCities,
} from "@/lib/queries/events"
import { getHomeStats } from "@/lib/queries/homepage"
import { getCurrentEdition } from "@/lib/queries/edition"
import { getFilterThemes } from "@/lib/queries/themes"
import { getPassSettings } from "@/lib/queries/site-settings"
import { formatNight } from "@/lib/festival/edition"
import { approximateCoordinate } from "@/lib/geo/approximate"
import { programmeHref } from "@/lib/festival/programme-url"
import {
  defaultProgrammeEdition,
  parseProgrammeEdition,
  type ProgrammeEdition,
} from "@/lib/festival/programme-edition"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { EventListCard } from "@/components/events/event-list-card"
import { Pagination } from "@/components/events/pagination"
import { FilterBar } from "@/components/events/filter-bar"
import { EventsSearchBar } from "@/components/events/events-search-bar"
import { ViewToggle } from "@/components/events/view-toggle"
import { EventsMapWrapper } from "@/components/events/events-map-wrapper"
import { NearbyButton } from "@/components/events/nearby-button"
import { PassBanner } from "@/components/pass-patrimoine/pass-banner"
import { PageHeader } from "@/components/editorial/page-header"
import { Notice } from "@/components/editorial/notice"
import { BUTTON_SECONDARY, CONTAINER, FILTER_CHIP } from "@/lib/ui/classes"
import { getTranslations } from "next-intl/server"
import { Archive, MapPin } from "lucide-react"
import type { Category, Department } from "@prisma/client"
import { localeAlternates } from "@/lib/seo/alternates"
import { ogImages } from "@/lib/seo/og-image"

export const revalidate = 300

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> => {
  const { locale } = (await params) as { locale: Locale }
  const t = await getTranslations({ locale, namespace: "events" })
  const title = t("title")
  const description = t("metaDescription")

  return {
    title,
    description,
    openGraph: {
      title: `${title} — Pierres en Lumières`,
      description,
      images: ogImages(),
    },
    alternates: localeAlternates(locale, `/evenements`),
  }
}

type EventsPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const parseSearchParams = (params: Record<string, string | string[] | undefined>) => {
  const getString = (key: string): string | undefined => {
    const val = params[key]
    return typeof val === "string" ? val : undefined
  }

  const page = parseInt(getString("page") ?? "1", 10)

  const lat = parseFloat(getString("lat") ?? "")
  const lng = parseFloat(getString("lng") ?? "")

  return {
    search: getString("search"),
    dates: getString("date")?.split(",").filter(Boolean),
    category: getString("category")?.toUpperCase() as Category | undefined,
    department: getString("dept")?.toUpperCase() as Department | undefined,
    accessible: getString("accessible") === "true",
    passPatrimoine: getString("pass") === "true",
    theme: getString("theme")?.toLowerCase() || undefined,
    page: isNaN(page) || page < 1 ? 1 : page,
    // Rounded here too: a hand-made precise link must not reach the cache key.
    lat: isNaN(lat) ? undefined : approximateCoordinate(lat),
    lng: isNaN(lng) ? undefined : approximateCoordinate(lng),
  }
}

const EventsPage = async ({ params, searchParams }: EventsPageProps) => {
  const { locale } = (await params) as { locale: Locale }
  const searchParamsData = await searchParams
  const view = (searchParamsData.view as string | undefined) ?? "grid"
  const requestedEdition = parseProgrammeEdition(
    typeof searchParamsData.edition === "string" ? searchParamsData.edition : undefined
  )
  const preferredEdition = requestedEdition ?? defaultProgrammeEdition()
  // Until the new programme is published, show the last edition rather than an empty page.
  const editionFallback =
    !requestedEdition &&
    preferredEdition === "current" &&
    (await countEditionEvents("current")) === 0
  const programmeEdition: ProgrammeEdition = editionFallback ? "past" : preferredEdition
  const passSettings = await getPassSettings()
  const parsedParams = parseSearchParams(searchParamsData)
  const filters = {
    ...parsedParams,
    // A stale ?pass=true link must not filter anything once the pass is switched off.
    passPatrimoine: passSettings.passEnabled && parsedParams.passPatrimoine,
    edition: programmeEdition,
  }

  const t = await getTranslations()
  const edition = await getCurrentEdition()
  const archive = programmeEdition === "past"
  const [
    { events, total, page, totalPages, outsideRadius, nearestDistanceKm },
    cities,
    counts,
    mapEvents,
    themes,
    nightStats,
  ] = await Promise.all([
    getEvents(filters, locale),
    getProgrammeCities(filters),
    getFilterCounts(filters),
    view === "map" ? getAllFilteredEventsForMap(filters, locale) : Promise.resolve([]),
    getFilterThemes(locale),
    // Per-night counts with the home page's rule, so both pages say the same.
    archive ? null : getHomeStats(edition),
  ])
  const editionLinks: { key: ProgrammeEdition; href: string; label: string }[] = [
    {
      key: "current",
      href: "/evenements?edition=current",
      label: t("events.editionCurrent", { year: edition.year }),
    },
    { key: "past", href: "/evenements?edition=past", label: t("events.editionPast") },
  ]
  // The other filters, to send them to another edition or another night.
  const otherFilters = Object.entries(searchParamsData).flatMap(([key, value]) =>
    key === "edition" || key === "page" || key === "date"
      ? []
      : [value ?? []].flat().map((item) => [key, item] as [string, string])
  )
  // Same filters, previous editions: offered when the current edition has no match.
  const pastSearch = new URLSearchParams([...otherFilters, ["edition", "past"]])
  // The same programme as a list: every parameter but the view.
  const listHref = programmeHref(
    new URLSearchParams(
      Object.entries(searchParamsData).flatMap(([key, value]) =>
        key === "view" ? [] : [value ?? []].flat().map((item) => [key, item] as [string, string])
      )
    )
  )
  // Night chips belong to the current edition only.
  const nights = (archive ? [] : edition.nights).map((night) => {
    const count = nightStats?.byNight[night.code] ?? 0
    return {
      value: night.code,
      label: formatNight(night, locale, "long"),
      full: formatNight(night, locale, "full"),
      count,
      upcoming: nightStats !== null && count === 0,
    }
  })
  // Only nights without any published event: their programme is still to come.
  const selectedNights = nights.filter((night) => filters.dates?.includes(night.value))
  const upcomingOnly = selectedNights.length > 0 && selectedNights.every((night) => night.upcoming)
  const upcomingNames = new Intl.ListFormat(locale, { type: "conjunction" }).format(
    selectedNights.map((night) =>
      locale === "fr" ? night.full.charAt(0).toLowerCase() + night.full.slice(1) : night.full
    )
  )
  const nightHref = (code: string) =>
    `/evenements?${new URLSearchParams([
      ...otherFilters,
      ...(requestedEdition ? [["edition", requestedEdition]] : []),
      ["date", code],
    ])}`

  return (
    <div data-archive={archive ? "" : undefined}>
      <PageHeader title={t("events.title")}>
        <nav aria-label={t("events.editionNav")} className="flex flex-wrap items-center gap-x-6">
          {editionLinks.map((link) => {
            const active = programmeEdition === link.key
            return (
              <Link
                key={link.key}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "text-ev-button inline-flex min-h-11 items-center gap-2 font-sans font-medium transition-colors",
                  active
                    ? "text-foreground decoration-primary underline decoration-2 underline-offset-8"
                    : "text-ed-bone hover:text-primary"
                )}
              >
                {link.key === "past" ? (
                  <Archive className="size-4 text-[#a9c0de]" aria-hidden="true" />
                ) : null}
                {link.label}
              </Link>
            )
          })}
        </nav>
        {editionFallback ? (
          <Notice role="status" className="mt-4">
            {t("events.editionFallback", { year: edition.year })}
          </Notice>
        ) : null}
        {archive ? (
          <Notice
            className="mt-4 max-w-3xl"
            icon={<Archive className="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />}
          >
            <p>{t("events.archiveNotice")}</p>
            {editionFallback ? null : (
              <Link
                href="/evenements?edition=current"
                className="text-primary mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4"
              >
                {t("events.archiveCurrentLink", { year: edition.year })}
              </Link>
            )}
          </Notice>
        ) : null}
      </PageHeader>

      <PassBanner page="programme" settings={passSettings} locale={locale} />

      <div className={cn(CONTAINER, "pb-16")}>
        <div className="mb-6">
          <Suspense>
            <EventsSearchBar cities={cities} />
          </Suspense>
        </div>

        <Suspense>
          <FilterBar
            nights={nights}
            total={total}
            counts={counts}
            themes={themes}
            passCount={passSettings.passEnabled ? counts.passPatrimoine : undefined}
            actions={
              <>
                <Suspense>
                  <NearbyButton />
                </Suspense>
                <ViewToggle />
              </>
            }
          />
        </Suspense>

        {outsideRadius && nearestDistanceKm !== null && (
          <Notice
            role="status"
            className="mt-6"
            icon={<MapPin className="text-primary mt-1 size-4 shrink-0" aria-hidden="true" />}
          >
            {t("events.nearbyFallback", { distance: nearestDistanceKm })}
          </Notice>
        )}

        <h2 className="sr-only">{t("events.results")}</h2>
        {events.length > 0 ? (
          view === "map" ? (
            <div className="mt-8 mb-10">
              <EventsMapWrapper events={mapEvents} keyboardList listHref={listHref} total={total} />
            </div>
          ) : (
            <>
              <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {events.map((event, index) => (
                  <EventListCard
                    key={event.id}
                    event={event}
                    priority={index < 3}
                    showPass={passSettings.passEnabled}
                    showYear={programmeEdition === "past"}
                  />
                ))}
              </div>

              <div className="mt-12">
                <Suspense>
                  <Pagination currentPage={page} totalPages={totalPages} />
                </Suspense>
              </div>
            </>
          )
        ) : (
          <div className="py-8">
            {upcomingOnly ? (
              <>
                <Notice role="status">
                  <p className="text-foreground font-medium">
                    {t("events.nightUpcomingTitle", { nights: upcomingNames })}
                  </p>
                  <p>{t("events.nightUpcomingHint", { count: selectedNights.length })}</p>
                </Notice>
                {nights.some((night) => !night.upcoming) ? (
                  <ul className="mt-6 flex flex-wrap gap-2" aria-label={t("events.otherNights")}>
                    {nights
                      .filter((night) => !night.upcoming)
                      .map((night) => (
                        <li key={night.value}>
                          <Link href={nightHref(night.value)} className={FILTER_CHIP}>
                            {night.label}
                            <span className="text-ed-mute">
                              · {t("filters.eventCount", { count: night.count })}
                            </span>
                          </Link>
                        </li>
                      ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <Notice role="status">
                <p className="text-foreground font-medium">{t("events.noResults")}</p>
                <p>{t("events.noResultsHint")}</p>
              </Notice>
            )}
            {programmeEdition === "current" && !upcomingOnly ? (
              <Link href={`/evenements?${pastSearch}`} className={cn(BUTTON_SECONDARY, "mt-6")}>
                {t("events.searchPast")}
              </Link>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}

export default EventsPage
