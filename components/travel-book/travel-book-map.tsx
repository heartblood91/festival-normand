"use client"

import dynamic from "next/dynamic"
import { useTranslations } from "next-intl"
import { isInNormandyBounds } from "@/lib/geo/normandy"
import { hasMapboxToken } from "@/lib/map/token"
import { MapBoundary } from "@/components/editorial/map-boundary"
import { MapConsentGate } from "@/components/editorial/map-consent"
import type { TravelBookEvent } from "@/lib/queries/travel-book"

const TravelBookMapCanvas = dynamic(
  () => import("./travel-book-map-canvas").then((mod) => ({ default: mod.TravelBookMapCanvas })),
  {
    ssr: false,
    loading: () => (
      <div className="bg-ed-bg-soft h-[300px] w-full motion-safe:animate-pulse md:h-[420px]" />
    ),
  }
)

export const TravelBookMap = ({ stops }: { stops: TravelBookEvent[] }) => {
  const t = useTranslations("travelBook")
  // Numbered before filtering, so the pins keep the list's numbers.
  const located = stops
    .map((stop, index) => ({ ...stop, number: index + 1 }))
    .filter(isInNormandyBounds)
    .map(({ id, number, title, city, slug, latitude, longitude }) => ({
      id,
      number,
      title,
      city,
      slug,
      latitude: latitude as number,
      longitude: longitude as number,
    }))
  if (located.length === 0 || !hasMapboxToken()) return null

  // A canvas map does not print reliably: the printed page keeps the list only.
  return (
    <section aria-label={t("mapTitle")} className="print:hidden">
      <MapBoundary>
        <MapConsentGate className="h-[300px] w-full md:h-[420px]">
          <TravelBookMapCanvas stops={located} />
        </MapConsentGate>
      </MapBoundary>
    </section>
  )
}
