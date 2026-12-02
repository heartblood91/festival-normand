import type { Locale } from "@/lib/i18n/config"
import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { prisma } from "@/lib/prisma"
import { requireRole } from "@/lib/rbac"
import { eventScopeWhere } from "@/lib/department-scope"
import { localizeEntity } from "@/lib/i18n/db"
import { PreviewBar } from "@/components/admin/preview-bar"
import Image from "next/image"
import { EventCommunity } from "@/components/event-detail/event-community"
import { EventEssentials } from "@/components/event-detail/event-essentials"
import { EventGallery } from "@/components/event-detail/event-gallery"
import { EventMapWrapper } from "@/components/event-detail/event-map-wrapper"
import type { LightboxPhoto } from "@/components/media/lightbox"
import { DEFAULT_EVENT_IMAGE } from "@/lib/events/default-image"
import { isInNormandyBounds } from "@/lib/geo/normandy"
import { isHtmlDescription } from "@/lib/events/description"
import { htmlToMarkdown } from "@/lib/utils/markdown"
import { MarkdownContent } from "@/components/news/markdown-content"
import { HEADING_2 } from "@/lib/ui/classes"
import { requireAdminPage } from "@/lib/rbac"

type EventPreviewPageProps = {
  params: Promise<{ locale: string; id: string }>
}

const EventPreviewPage = async ({ params }: EventPreviewPageProps) => {
  await requireAdminPage()
  const { locale, id } = (await params) as { locale: Locale; id: string }
  const t = await getTranslations()
  const user = await requireRole("EDITOR")

  const rawEvent = await prisma.event.findFirst({
    where: { id, ...eventScopeWhere(user) },
    include: {
      photos: {
        orderBy: { order: "asc" },
        select: { url: true, credit: true, title: true, order: true, altFr: true, altEn: true },
      },
      themes: {
        orderBy: [{ order: "asc" }, { nameFr: "asc" }],
        select: { slug: true, nameFr: true, nameEn: true, color: true },
      },
      associations: {
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, url: true, logo: true },
      },
    },
    omit: { socialLinksCheckedAt: true },
  })

  if (!rawEvent) {
    notFound()
  }

  const event = {
    ...localizeEntity(rawEvent, locale, ["title", "description", "pricing", "coverImageAlt"]),
    dateStart: rawEvent.dateStart?.toISOString() ?? null,
    dateEnd: rawEvent.dateEnd?.toISOString() ?? null,
    createdAt: rawEvent.createdAt.toISOString(),
    updatedAt: rawEvent.updatedAt.toISOString(),
    photos: rawEvent.photos.map(({ altFr, altEn, ...photo }) => ({
      ...photo,
      alt: (locale === "en" && altEn) || altFr,
    })),
    themes: rawEvent.themes.map((theme) => ({
      slug: theme.slug,
      name: localizeEntity(theme, locale, ["name"]).name,
      color: theme.color,
    })),
  }

  // Same photo mapping as the public page, so editors judge the real layout.
  const sources: {
    url: string
    credit?: string | null
    title?: string | null
    alt?: string | null
  }[] =
    event.photos.length > 0
      ? event.photos.map((photo) => ({
          url: photo.url,
          credit: photo.credit,
          title: photo.title,
          alt: photo.alt,
        }))
      : [{ url: event.coverImage ?? DEFAULT_EVENT_IMAGE }, ...event.images.map((url) => ({ url }))]
  const photos: LightboxPhoto[] = sources.map((photo, index) => ({
    key: `${index}:${photo.url}`,
    url: photo.url,
    alt:
      photo.alt?.trim() ||
      (index === 0 && photo.url === event.coverImage && event.coverImageAlt) ||
      photo.title?.trim() ||
      event.title,
    title: photo.title?.trim() || null,
    credit: photo.credit ?? null,
  }))
  const [hero] = photos
  const hasNormandyCoordinates = isInNormandyBounds(event)

  return (
    <>
      <PreviewBar backUrl={`/admin/events/${id}/edit`} />
      <article className="pb-16 font-sans">
        <figure className="relative aspect-[16/10] w-full overflow-hidden sm:aspect-[2/1] md:aspect-auto md:h-[clamp(280px,42vh,520px)]">
          <Image
            src={hero.url}
            alt={hero.alt}
            fill
            sizes="100vw"
            priority
            className="object-cover"
          />
          {hero.credit ? (
            <figcaption className="bg-ed-bg-deep/75 text-ed-bone text-ev-label absolute right-3 bottom-3 px-2 py-0.5 backdrop-blur-sm">
              © {hero.credit}
            </figcaption>
          ) : null}
        </figure>

        <div className="mx-auto mt-5 max-w-7xl px-4 md:mt-6 md:px-6">
          <h1 className="text-foreground font-display max-w-4xl text-[clamp(1.75rem,1.1rem+2.8vw,3.5rem)] leading-[1.05] font-normal tracking-[-0.02em] text-balance break-words italic">
            {event.title}
          </h1>
        </div>

        <EventEssentials event={event} locale={locale} className="mt-5 md:mt-6" />

        <div className="mx-auto mt-10 max-w-7xl space-y-10 px-4 md:px-6">
          {photos.length > 1 ? <EventGallery photos={photos} /> : null}

          <section aria-labelledby="about-title">
            <h2 id="about-title" className={HEADING_2}>
              {t("events.aboutTitle")}
            </h2>
            <div className="mt-6 max-w-[65ch]">
              {isHtmlDescription(event.description) ? (
                <MarkdownContent content={htmlToMarkdown(event.description)} variant="reading" />
              ) : (
                <div className="space-y-5">
                  {event.description
                    .split("\n")
                    .filter((paragraph) => paragraph.trim().length > 0)
                    .map((paragraph, i) => (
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
          </section>

          {hasNormandyCoordinates ? (
            <section aria-labelledby="getting-there-title">
              <h2 id="getting-there-title" className={HEADING_2}>
                {t("events.gettingThere")}
              </h2>
              <div className="mt-6">
                <EventMapWrapper
                  latitude={event.latitude as number}
                  longitude={event.longitude as number}
                  title={event.title}
                  locale={locale}
                  suggestions={[]}
                  neighbours={[]}
                  labels={{
                    venue: t("events.mapVenue"),
                    visitor: t("events.mapVisitor"),
                    map: t("events.mapLabel", { title: event.title, count: 0 }),
                  }}
                />
              </div>
            </section>
          ) : null}

          <div className="grid gap-10 lg:grid-cols-3">
            <EventCommunity event={event} />
          </div>
        </div>
      </article>
    </>
  )
}

export default EventPreviewPage
