"use client"

import { useEffect, useRef } from "react"
import maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { mapLocale } from "@/lib/map/map-locale"
import { MAP_STYLE, setupMapLabels } from "@/lib/map/style"
import { MAP_COLORS } from "@/lib/map/colors"
import { buildMarker, popupHtml } from "@/lib/map/markers"
import { distanceKm } from "@/lib/geo/distance"
import { formatCity } from "@/lib/text/title-case"
import { addUserLocation } from "@/lib/map/user-location"
import { useUserLocationLabels } from "@/components/map/use-user-location-labels"

// Beyond this the venue framing is kept; the status line still gives the distance.
const VISITOR_FRAME_MAX_KM = 150

type Neighbour = {
  slug: string
  title: string
  latitude: number
  longitude: number
  city: string
  distanceKm: number
}

type EventMapProps = {
  latitude: number
  longitude: number
  title: string
  locale: string
  /** Numbered suggestions, same order as the list under the map */
  suggestions: Neighbour[]
  /** Other sites, shown as small dots for the regional picture */
  neighbours: Neighbour[]
  labels: { venue: string; visitor: string; map: string }
  /** The visitor's position once "Me situer" succeeded; never stored. A device position is
   * drawn by the shared "you are here" dot; only a typed town (`place`) gets its own marker. */
  visitor?: { latitude: number; longitude: number; place?: string } | null
}

// Titles come from editors and Tourinsoft: never inject them as raw HTML.
const EventMap = ({
  latitude,
  longitude,
  title,
  locale,
  suggestions,
  neighbours,
  labels,
  visitor = null,
}: EventMapProps) => {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<maplibregl.Map | null>(null)
  const locationLabels = useUserLocationLabels()

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return

    const map = new maplibregl.Map({
      container: mapRef.current,
      style: MAP_STYLE,
      center: [longitude, latitude],
      zoom: 11,
      cooperativeGestures: true,
      locale: mapLocale(locale),
    })

    map.addControl(new maplibregl.NavigationControl(), "top-right")
    const removeUserLocation = addUserLocation(map, locationLabels)
    map.once("style.load", () => setupMapLabels(map, locale))

    const addNeighbour = (n: Neighbour, el: HTMLDivElement) => {
      const href = `/${locale}/evenement/${n.slug}`
      el.addEventListener("click", (e) => {
        e.stopPropagation()
        window.location.href = href
      })
      new maplibregl.Marker({ element: el })
        .setLngLat([n.longitude, n.latitude])
        .setPopup(
          new maplibregl.Popup({ offset: 18, closeButton: false }).setHTML(
            popupHtml(n.title, `${formatCity(n.city)} · ${n.distanceKm} km`, href)
          )
        )
        .addTo(map)
    }

    // Regional picture first, so numbered suggestions and the event stay on top
    const suggested = new Set(suggestions.map((n) => n.slug))
    neighbours
      .filter((n) => !suggested.has(n.slug))
      .forEach((n) => addNeighbour(n, buildMarker(n.title, MAP_COLORS.amber, 10, MAP_COLORS.ink)))
    suggestions.forEach((n, index) =>
      addNeighbour(
        n,
        buildMarker(n.title, MAP_COLORS.amber, 24, MAP_COLORS.cream, String(index + 1))
      )
    )

    // Current event: the biggest marker, cream inside an amber ring, so it reads apart from the suggestions
    new maplibregl.Marker({
      element: buildMarker(`${title} — ${labels.venue}`, MAP_COLORS.cream, 30, MAP_COLORS.amber),
    })
      .setLngLat([longitude, latitude])
      .setPopup(
        new maplibregl.Popup({ offset: 22, closeButton: false }).setHTML(
          popupHtml(title, labels.venue)
        )
      )
      .addTo(map)

    // Frame the event and its suggestions; the rest of the region stays reachable by zooming out
    if (suggestions.length > 0) {
      const bounds = new maplibregl.LngLatBounds([longitude, latitude], [longitude, latitude])
      suggestions.forEach((n) => bounds.extend([n.longitude, n.latitude]))
      map.fitBounds(bounds, { padding: 50, maxZoom: 12, duration: 0 })
    }

    mapInstanceRef.current = map

    return () => {
      removeUserLocation()
      map.remove()
      mapInstanceRef.current = null
    }
  }, [latitude, longitude, title, locale, suggestions, neighbours, labels, locationLabels])

  // Declared after the creation effect, so it runs once the map exists in the same commit.
  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map || !visitor) return
    const marker = visitor.place
      ? new maplibregl.Marker({ element: buildMarker(labels.visitor, "#38bdf8", 16, "#fff") })
          .setLngLat([visitor.longitude, visitor.latitude])
          .addTo(map)
      : null
    if (distanceKm(visitor, { latitude, longitude }) <= VISITOR_FRAME_MAX_KM) {
      const bounds = new maplibregl.LngLatBounds([longitude, latitude], [longitude, latitude])
      bounds.extend([visitor.longitude, visitor.latitude])
      map.fitBounds(bounds, {
        padding: 60,
        maxZoom: 13,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500,
      })
    }
    return () => {
      marker?.remove()
    }
  }, [visitor, latitude, longitude, labels.visitor])

  return (
    <div
      ref={mapRef}
      className="border-primary/20 h-[300px] w-full border md:h-[420px]"
      role="region"
      aria-label={labels.map}
    />
  )
}

export { EventMap }
