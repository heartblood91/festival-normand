"use client"

import { useEffect, useEffectEvent, useRef } from "react"
import mapboxgl from "mapbox-gl"
import "mapbox-gl/dist/mapbox-gl.css"
import { useLocale, useTranslations } from "next-intl"
import { mapboxLocale } from "@/lib/map/mapbox-locale"
import { mapboxToken } from "@/lib/map/token"
import { MAP_COLORS } from "@/lib/map/colors"
import { buildMarker, popupHtml } from "@/lib/map/markers"

export type MapStop = {
  id: string
  number: number
  title: string
  city: string | null
  slug: string
  latitude: number
  longitude: number
}

const samePlace = (stop: MapStop) => `${stop.latitude.toFixed(5)},${stop.longitude.toFixed(5)}`

// Titles come from editors and Tourinsoft: popupHtml escapes them.
export const TravelBookMapCanvas = ({ stops }: { stops: MapStop[] }) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const mapRef = useRef<HTMLDivElement>(null)
  // Rebuild only when the stops change, not on every render of the page.
  const key = stops.map((stop) => `${stop.id}:${stop.number}`).join(",")

  const createMap = useEffectEvent((container: HTMLDivElement) => {
    const current = stops
    mapboxgl.accessToken = mapboxToken()
    const map = new mapboxgl.Map({
      container,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [current[0].longitude, current[0].latitude],
      zoom: 11,
      cooperativeGestures: true,
      attributionControl: true,
      locale: mapboxLocale(locale),
    })
    map.addControl(new mapboxgl.NavigationControl(), "top-right")

    const pins = new Map<string, MapStop[]>()
    for (const stop of current)
      pins.set(samePlace(stop), [...(pins.get(samePlace(stop)) ?? []), stop])

    for (const group of pins.values()) {
      const [first] = group
      const label = group.map((stop) => stop.number).join(",")
      const size = Math.max(28, 14 + 7 * label.length)
      const popup =
        group.length === 1
          ? popupHtml(
              first.title,
              [t("stop", { n: first.number }), first.city].filter(Boolean).join(" · "),
              `/${locale}/evenement/${first.slug}`
            )
          : popupHtml(
              group.map((stop) => `${stop.number}. ${stop.title}`).join(" / "),
              first.city ?? ""
            )
      new mapboxgl.Marker({
        element: buildMarker(
          group.map((stop) => stop.title).join(" ; "),
          MAP_COLORS.amber,
          size,
          MAP_COLORS.cream,
          label
        ),
      })
        .setLngLat([first.longitude, first.latitude])
        .setPopup(new mapboxgl.Popup({ offset: size / 2 + 6, closeButton: false }).setHTML(popup))
        .addTo(map)
    }

    if (pins.size > 1) {
      const bounds = new mapboxgl.LngLatBounds()
      current.forEach((stop) => bounds.extend([stop.longitude, stop.latitude]))
      map.fitBounds(bounds, { padding: 50, maxZoom: 12, duration: 0 })
    }
    return map
  })

  useEffect(() => {
    if (!mapRef.current) return
    const map = createMap(mapRef.current)
    return () => map.remove()
  }, [key, locale])

  return (
    <div
      ref={mapRef}
      className="border-primary/20 h-[300px] w-full border md:h-[420px] lg:h-[min(560px,calc(100vh-var(--header-offset)-3rem))]"
    />
  )
}
