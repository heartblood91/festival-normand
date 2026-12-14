import type { Metadata } from "next"
import type { Locale } from "@/lib/i18n/config"
import { notFound } from "next/navigation"
import Image from "next/image"
import { ChevronRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { getEventBySlug, getGenericCoverUrls, getNeighbourEvents } from "@/lib/queries/events"
import { pickNearbySuggestions } from "@/lib/events/nearby"
import { NearbySuggestions } from "@/components/event-detail/nearby-suggestions"
import { EventContact } from "@/components/event-detail/event-contact"
import { EventEssentials } from "@/components/event-detail/event-essentials"
import { EventActions } from "@/components/event-detail/event-actions"
import { EventSection } from "@/components/event-detail/event-section"
import { EventGallery } from "@/components/event-detail/event-gallery"
import { GettingThere } from "@/components/event-detail/getting-there"
import { GoFurther } from "@/components/event-detail/go-further"
import type { LightboxPhoto } from "@/components/media/lightbox"
import { eventPhotoSources } from "@/lib/events/photo-sources"
import { splitEventVisuals } from "@/lib/events/generic-covers"
import { isInNormandyBounds } from "@/lib/geo/normandy"
import { directionsUrl } from "@/lib/geo/directions"
import { eventPassPage } from "@/lib/pass-patrimoine/url"
import { PassBanner } from "@/components/pass-patrimoine/pass-banner"
import { getPassSettings } from "@/lib/queries/site-settings"
import { EventReviews } from "@/components/event-detail/event-reviews"
import { EventCommunity, communitySocials } from "@/components/event-detail/event-community"
import { getEventReviews } from "@/lib/queries/reviews"
import { archivedEditionYear } from "@/lib/festival/programme-edition"
import { getCurrentEdition } from "@/lib/queries/edition"
import { MarkdownContent } from "@/components/news/markdown-content"
import { htmlToMarkdown } from "@/lib/utils/markdown"
import { descriptionToPlainText, isHtmlDescription } from "@/lib/events/description"
import { fallbackLang } from "@/lib/i18n/db"
import { HEADING_3 } from "@/lib/ui/classes"
import { eventStructuredData, jsonForScript } from "@/lib/events/structured-data"
import { localeAlternates } from "@/lib/seo/alternates"
import { ogImages } from "@/lib/seo/og-image"

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pierresenlumieres.fr"

export const revalidate = 1800
// Fail the build instead of serving 500s if a dynamic API (headers, cookies)
// sneaks into this ISR route: on-demand renders of new slugs would crash.
export const dynamic = "error"

// Every slug renders on its first request, then lives in the ISR cache: the
// build never queries the database (prerendering all slugs exhausted Neon).
export const dynamicParams = true

export const generateStaticParams = async (): Promise<{ locale: string; slug: string }[]> => []

type EventDetailPageProps = {
  params: Promise<{ locale: string; slug: string }>
}

export const generateMetadata = async ({ params }: EventDetailPageProps): Promise<Metadata> => {
  const { locale, slug } = (await params) as { locale: Locale; slug: string }
  const event = await getEventBySlug(slug, locale)

  if (!event) {
    return { title: locale === "en" ? "Event not found" : "Événement introuvable" }
  }

  const description = descriptionToPlainText(event.description).slice(0, 160)
  const visuals = splitEventVisuals(eventPhotoSources(event), await getGenericCoverUrls())

  return {
    title: event.title,
    description,
    openGraph: {
      title: event.title,
      description,
      images: ogImages((visuals.photos[0] ?? visuals.illustration)?.url ?? event.coverImage),
      type: "article",
    },
    alternates: localeAlternates(locale, `/evenement/${slug}`),
  }
}

const EventDetailPage = async ({ params }: EventDetailPageProps) => {
  const { locale, slug } = (await params) as { locale: Locale; slug: string }
  setRequestLocale(locale)
  const t = await getTranslations()
  const event = await getEventBySlug(slug, locale)

  if (!event) {
    notFound()
  }

  const { year: currentYear } = await getCurrentEdition()
  const editionYear = new Date(event.dateStart).getFullYear()
  const hasNormandyCoordinates = isInNormandyBounds(event)
  const neighbours = hasNormandyCoordinates
    ? await getNeighbourEvents(
        slug,
        event.latitude as number,
        event.longitude as number,
        locale,
        editionYear
      )
    : []
  const nearby = pickNearbySuggestions(event, neighbours)
  const archivedYear = archivedEditionYear(event.dateStart, currentYear)
  const reviews = await getEventReviews(event.id)
  const passSettings = await getPassSettings()
  const passPage = eventPassPage(event.passPatrimoineUrl, passSettings.passEnabled)
  const directionsHref = directionsUrl(event)

  // Festival posters never stand for the place: the first real photo leads, the poster
  // only shows, uncropped and small, when the event has no photo of its own.
  const { photos: sources, illustration } = splitEventVisuals(
    eventPhotoSources(event),
    await getGenericCoverUrls()
  )
  // The alt falls back from the photo's own description to the cover's, the photo title and the
  // event title; `lang` follows the text actually used (French on an English page if untranslated).
  const describe = (photo: (typeof sources)[number]) => {
    if (photo.alt?.trim()) return { alt: photo.alt.trim(), lang: photo.altLang }
    if (photo.url === event.coverImage && event.coverImageAlt) {
      return { alt: event.coverImageAlt, lang: fallbackLang(event, "coverImageAlt") }
    }
    if (photo.title?.trim()) {
      return { alt: photo.title.trim(), lang: locale === "en" ? "fr" : undefined }
    }
    return { alt: event.title, lang: fallbackLang(event, "title") }
  }
  const photos: LightboxPhoto[] = sources.map((photo, index) => ({
    key: `${index}:${photo.url}`,
    url: photo.url,
    ...describe(photo),
    title: photo.title?.trim() || null,
    credit: photo.credit ?? null,
  }))
  const hero = photos.at(0)
  const paragraphs = event.description.split("\n").filter((p) => p.trim().length > 0)
  const hasOrganizer = Boolean(
    event.organizer ||
    event.email ||
    event.phone ||
    event.website ||
    communitySocials(event).length > 0 ||
    event.associations.length > 0
  )
  const structuredData = eventStructuredData(
    {
      ...event,
      latitude: hasNormandyCoordinates ? event.latitude : null,
      longitude: hasNormandyCoordinates ? event.longitude : null,
    },
    {
      url: `${BASE_URL}/${locale}/evenement/${slug}`,
      images: (illustration ? [illustration] : photos).slice(0, 3).map((photo) => photo.url),
      locale,
    }
  )

  return (
    <>
      {structuredData ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonForScript(structuredData) }}
        />
      ) : null}
      <nav
        aria-label={t("a11y.breadcrumb")}
        className="mx-auto max-w-7xl px-4 pt-3 font-sans md:px-6"
      >
        <ol
          data-inline-links
          className="text-ed-mute text-ev-label flex min-w-0 items-center gap-2"
        >
          <li className="shrink-0">
            <Link href="/" className="hover:text-primary underline-offset-4 hover:underline">
              {t("events.breadcrumbHome")}
            </Link>
          </li>
          <li aria-hidden="true" className="shrink-0">
            <ChevronRight className="size-3.5" />
          </li>
          <li className="shrink-0">
            <Link
              href="/evenements"
              className="hover:text-primary underline-offset-4 hover:underline"
            >
              {t("nav.events")}
            </Link>
          </li>
          <li aria-hidden="true" className="shrink-0">
            <ChevronRight className="size-3.5" />
          </li>
          <li className="min-w-0">
            <span
              aria-current="page"
              lang={fallbackLang(event, "title")}
              className="text-ed-bone block truncate"
            >
              {event.title}
            </span>
          </li>
        </ol>
      </nav>

      <article className="pb-20 font-sans md:pb-24" data-archive={archivedYear ? "" : undefined}>
        {/* Photo first: the place is what visitors recognise. Credits stay visible on every photo.
            From lg the photo yields to the window height, so a two-line title and the essentials
            (when, where, price, access) still fit above the fold at 1366×768. */}
        {hero ? (
          <figure className="relative mt-4 aspect-[16/10] w-full overflow-hidden sm:aspect-[2/1] md:mt-4 md:aspect-auto md:h-[clamp(240px,34vh,520px)] lg:h-[clamp(200px,min(34vh,calc(100svh-548px)),520px)]">
            <Image
              src={hero.url}
              alt={hero.alt}
              lang={hero.lang}
              fill
              sizes="100vw"
              priority
              fetchPriority="high"
              className="object-cover"
            />
            {hero.credit ? (
              <figcaption className="bg-ed-bg-deep/75 text-ed-bone text-ev-label absolute right-3 bottom-3 px-2 py-0.5 backdrop-blur-sm">
                © {hero.credit}
              </figcaption>
            ) : null}
          </figure>
        ) : illustration ? (
          // The festival poster repeats the site's name: decorative, never cropped, and left out
          // on short screens so the title and the dates come first.
          <div
            data-testid="event-illustration"
            className="relative mt-4 h-28 w-full bg-black sm:h-36 lg:h-44 [@media(max-height:30rem)]:hidden"
          >
            <Image
              src={illustration.url}
              alt=""
              fill
              sizes="(min-width: 1024px) 320px, 240px"
              priority
              className="object-contain"
            />
          </div>
        ) : null}

        <div className="mx-auto mt-5 max-w-7xl px-4 md:mt-6 md:px-6">
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/evenements?category=${event.category.toLowerCase()}`}
              className="border-primary/50 text-primary hover:bg-primary/10 text-ev-label inline-flex min-h-11 items-center border px-3 font-medium transition-colors md:pointer-fine:min-h-8"
            >
              {t(`categories.${event.category}`)}
            </Link>
            {archivedYear ? (
              <span
                data-testid="edition-archive"
                className="border-ed-mute/50 text-ed-bone text-ev-label inline-flex min-h-8 items-center border px-3 font-medium"
              >
                {t("events.archivedEdition", { year: archivedYear })}
              </span>
            ) : null}
          </div>
          <h1
            lang={fallbackLang(event, "title")}
            className="text-foreground font-display mt-3 max-w-4xl text-[clamp(1.75rem,1.1rem+2.8vw,3.5rem)] leading-[1.05] font-normal tracking-[-0.02em] text-balance break-words italic"
          >
            {event.title}
          </h1>
        </div>

        <EventEssentials event={event} locale={locale} className="mt-5 md:mt-6" />
        <EventActions
          eventId={event.id}
          title={event.title}
          dateStart={event.dateStart}
          directionsHref={directionsHref}
          archivedYear={archivedYear}
          className="mt-6 md:mt-8"
        />

        <EventSection id="about-title" title={t("events.aboutTitle")} landmark={false}>
          <div className="lg:grid lg:grid-cols-12 lg:gap-x-12">
            <div
              lang={fallbackLang(event, "description")}
              className="max-w-[65ch] min-w-0 lg:col-span-8"
            >
              {isHtmlDescription(event.description) ? (
                // Edited in the admin rich-text editor: same rendering as pages and news.
                <MarkdownContent content={htmlToMarkdown(event.description)} variant="reading" />
              ) : (
                <div className="space-y-5">
                  {paragraphs.map((paragraph, i) => (
                    <p
                      key={i}
                      className="text-ed-bone text-ev-body text-pretty break-words md:text-lg/[1.7]"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              )}
            </div>
            {event.themes.length > 0 ? (
              <div className="mt-10 lg:col-span-4 lg:mt-0">
                <h3 className={HEADING_3}>{t("events.themes")}</h3>
                <ul className="mt-4 space-y-1">
                  {event.themes.map((theme) => (
                    <li key={theme.slug}>
                      <Link
                        href={`/evenements?theme=${theme.slug}`}
                        className="text-foreground hover:text-primary text-ev-data inline-flex min-h-11 items-center gap-2.5"
                      >
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: theme.color }}
                          aria-hidden="true"
                        />
                        {theme.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </EventSection>

        {photos.length > 1 ? (
          <EventSection id="photos-title" title={t("events.photosTitle")} landmark={false}>
            <EventGallery photos={photos} initialIndex={1} />
          </EventSection>
        ) : null}

        <EventSection id="getting-there-title" title={t("events.gettingThere")}>
          <GettingThere
            venue={{
              title: event.title,
              location: event.location,
              postalCode: event.postalCode,
              city: event.city,
              latitude: hasNormandyCoordinates ? (event.latitude as number) : null,
              longitude: hasNormandyCoordinates ? (event.longitude as number) : null,
            }}
            directionsHref={directionsHref}
            suggestions={nearby.items}
            neighbours={neighbours}
            mapLabel={t("events.mapLabel", { title: event.title, count: nearby.items.length })}
          >
            <NearbySuggestions
              items={nearby.items}
              sameDay={nearby.sameDay}
              withMap={hasNormandyCoordinates}
              locale={locale}
              archived={archivedYear !== null}
            />
          </GettingThere>
        </EventSection>

        <EventReviews
          slug={slug}
          locale={locale}
          summary={reviews}
          dateStart={event.dateStart}
          dateEnd={event.dateEnd}
        />

        <GoFurther
          historyUrl={event.historyUrl}
          fundraising={{
            url: event.fundraisingUrl,
            title: event.fundraisingTitle,
            image: event.fundraisingImage,
          }}
          passPage={passPage}
        />

        {hasOrganizer ? (
          <EventSection id="organizer-title" title={t("events.organizer")} landmark={false}>
            <div className="grid gap-10 lg:grid-cols-3">
              <EventContact event={event} />
              <EventCommunity event={event} />
            </div>
          </EventSection>
        ) : null}
      </article>

      {passPage ? null : <PassBanner page="event" settings={passSettings} locale={locale} />}
    </>
  )
}

export default EventDetailPage
