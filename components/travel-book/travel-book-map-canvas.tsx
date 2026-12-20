"use client"

import { useEffect, useEffectEvent, useRef } from "react"
import maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { useLocale, useTranslations } from "next-intl"
import { mapLocale } from "@/lib/map/map-locale"
import { MAP_STYLE, setupMapLabels } from "@/lib/map/style"
import { MAP_COLORS } from "@/lib/map/colors"
import { buildMarker, buildStartMarker, popupHtml } from "@/lib/map/markers"
import { addUserLocation } from "@/lib/map/user-location"
import { useUserLocationLabels } from "@/components/map/use-user-location-labels"

export type MapStop = {
  id: string
  number: number
  title: string
  city: string | null
  slug: string
  latitude: number
  longitude: number
}

export type MapStart = { name: string; latitude: number; longitude: number }

type TravelBookMapCanvasProps = { stops: MapStop[]; start: MapStart | null }

const samePlace = (stop: MapStop) => `${stop.latitude.toFixed(5)},${stop.longitude.toFixed(5)}`

// Titles come from editors and Tourinsoft: popupHtml escapes them.
export const TravelBookMapCanvas = ({ stops, start }: TravelBookMapCanvasProps) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const mapRef = useRef<HTMLDivElement>(null)
  const locationLabels = useUserLocationLabels()
  // Rebuild only when the stops or the start point change, not on every render of the page.
  const key = [
    ...stops.map((stop) => `${stop.id}:${stop.number}`),
    start ? `${start.latitude},${start.longitude},${start.name}` : "",
  ].join(",")

  const createMap = useEffectEvent((container: HTMLDivElement) => {
    const current = stops
    const map = new maplibregl.Map({
      container,
      style: MAP_STYLE,
      center: [current[0].longitude, current[0].latitude],
      zoom: 11,
      cooperativeGestures: true,
      locale: mapLocale(locale),
    })
    map.addControl(new maplibregl.NavigationControl(), "top-right")
    map.once("style.load", () => setupMapLabels(map, locale))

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
      new maplibregl.Marker({
        element: buildMarker(
          group.map((stop) => stop.title).join(" ; "),
          MAP_COLORS.amber,
          size,
          MAP_COLORS.cream,
          label
        ),
      })
        .setLngLat([first.longitude, first.latitude])
        .setPopup(new maplibregl.Popup({ offset: size / 2 + 6, closeButton: false }).setHTML(popup))
        .addTo(map)
    }

    if (start) {
      new maplibregl.Marker({ element: buildStartMarker(t("mapStart", { place: start.name })) })
        .setLngLat([start.longitude, start.latitude])
        .setPopup(
          new maplibregl.Popup({ offset: 22, closeButton: false }).setHTML(
            popupHtml(t("startTitle"), start.name)
          )
        )
        .addTo(map)
    }

    if (pins.size + (start ? 1 : 0) > 1) {
      const bounds = new maplibregl.LngLatBounds()
      current.forEach((stop) => bounds.extend([stop.longitude, stop.latitude]))
      if (start) bounds.extend([start.longitude, start.latitude])
      map.fitBounds(bounds, { padding: 50, maxZoom: 12, duration: 0 })
    }
    return { map, removeUserLocation: addUserLocation(map, locationLabels) }
  })

  useEffect(() => {
    if (!mapRef.current) return
    const { map, removeUserLocation } = createMap(mapRef.current)
    return () => {
      removeUserLocation()
      map.remove()
    }
  }, [key, locale])

  return (
    <div
      ref={mapRef}
      className="border-primary/20 h-[300px] w-full border md:h-[420px] lg:h-[min(540px,calc(100vh-var(--header-offset)-12rem))]"
    />
  )
}
