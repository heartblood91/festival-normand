import type { Locale } from "@/lib/i18n/config"
import { parisOffset } from "@/lib/festival/edition"
import { descriptionToPlainText } from "@/lib/events/description"
import { formatCity } from "@/lib/text/title-case"

type StructuredEvent = {
  title: string
  description: string
  dateStart: string | null
  dateEnd: string | null
  timeStart: string | null
  timeEnd: string | null
  location: string
  city: string
  postalCode: string
  latitude: number | null
  longitude: number | null
  pricingType: "UNKNOWN" | "FREE" | "PAID"
  organizer: string | null
  website: string | null
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d/

// Days are stored at midnight UTC and times apart, as Normandy wall-clock times.
const dateTime = (iso: string, time: string | null) => {
  const day = iso.slice(0, 10)
  const clock = time?.match(TIME)?.[0]
  return clock ? `${day}T${clock}:00${parisOffset(day)}` : day
}

const nextDay = (iso: string) => {
  const day = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + 1)
  return day.toISOString()
}

// Times are daily hours: a night ending before it starts (22:00 – 03:00) ends the
// morning after the last day.
const endDay = (dateStart: string, { dateEnd, timeStart, timeEnd }: StructuredEvent) => {
  const day = dateEnd ?? dateStart
  const start = timeStart?.match(TIME)?.[0]
  const end = timeEnd?.match(TIME)?.[0]
  return start && end && end < start ? nextDay(day) : day
}

/** schema.org Event of an event page, for search engines' event results. */
export const eventStructuredData = (
  event: StructuredEvent,
  { url, images, locale }: { url: string; images: string[]; locale: Locale }
) => {
  if (!event.dateStart) return null
  const located = event.latitude !== null && event.longitude !== null
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: descriptionToPlainText(event.description).slice(0, 500),
    url,
    inLanguage: locale,
    image: images.map((image) => new URL(image, url).href),
    startDate: dateTime(event.dateStart, event.timeStart),
    endDate: dateTime(endDay(event.dateStart, event), event.timeEnd),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    ...(event.pricingType === "FREE" ? { isAccessibleForFree: true } : {}),
    location: {
      "@type": "Place",
      name: event.location,
      address: {
        "@type": "PostalAddress",
        addressLocality: formatCity(event.city),
        postalCode: event.postalCode,
        addressRegion: "Normandie",
        addressCountry: "FR",
      },
      ...(located
        ? {
            geo: {
              "@type": "GeoCoordinates",
              latitude: event.latitude,
              longitude: event.longitude,
            },
          }
        : {}),
    },
    ...(event.organizer
      ? {
          organizer: {
            "@type": "Organization",
            name: event.organizer,
            ...(event.website ? { url: event.website } : {}),
          },
        }
      : {}),
  }
}

/** JSON for an inline script: "<" is escaped so a text cannot close the tag. */
export const jsonForScript = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c")
