"use client"

import { useEffect, useRef } from "react"
import mapboxgl from "mapbox-gl"
import "mapbox-gl/dist/mapbox-gl.css"
import { mapboxLocale } from "@/lib/map/mapbox-locale"
import { mapboxToken } from "@/lib/map/token"
import { MAP_COLORS } from "@/lib/map/colors"
import { buildMarker, popupHtml } from "@/lib/map/markers"
import { distanceKm } from "@/lib/geo/distance"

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
  /** The visitor's position once "Me situer" succeeded; never stored. */
  visitor?: { latitude: number; longitude: number } | null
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
  const mapInstanceRef = useRef<mapboxgl.Map | null>(null)

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return

    mapboxgl.accessToken = mapboxToken()

    const map = new mapboxgl.Map({
      container: mapRef.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [longitude, latitude],
      zoom: 11,
      cooperativeGestures: true,
      attributionControl: true,
      locale: mapboxLocale(locale),
    })

    map.addControl(new mapboxgl.NavigationControl(), "top-right")

    const addNeighbour = (n: Neighbour, el: HTMLDivElement) => {
      const href = `/${locale}/evenement/${n.slug}`
      el.addEventListener("click", (e) => {
        e.stopPropagation()
        window.location.href = href
      })
      new mapboxgl.Marker({ element: el })
        .setLngLat([n.longitude, n.latitude])
        .setPopup(
          new mapboxgl.Popup({ offset: 18, closeButton: false }).setHTML(
            popupHtml(n.title, `${n.city} · ${n.distanceKm} km`, href)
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
    new mapboxgl.Marker({
      element: buildMarker(`${title} — ${labels.venue}`, MAP_COLORS.cream, 30, MAP_COLORS.amber),
    })
      .setLngLat([longitude, latitude])
      .setPopup(
        new mapboxgl.Popup({ offset: 22, closeButton: false }).setHTML(
          popupHtml(title, labels.venue)
        )
      )
      .addTo(map)

    // Frame the event and its suggestions; the rest of the region stays reachable by zooming out
    if (suggestions.length > 0) {
      const bounds = new mapboxgl.LngLatBounds([longitude, latitude], [longitude, latitude])
      suggestions.forEach((n) => bounds.extend([n.longitude, n.latitude]))
      map.fitBounds(bounds, { padding: 50, maxZoom: 12, duration: 0 })
    }

    mapInstanceRef.current = map

    return () => {
      map.remove()
      mapInstanceRef.current = null
    }
  }, [latitude, longitude, title, locale, suggestions, neighbours, labels])

  // Declared after the creation effect, so it runs once the map exists in the same commit.
  useEffect(() => {
    const map = mapInstanceRef.current
    if (!map || !visitor) return
    const marker = new mapboxgl.Marker({
      element: buildMarker(labels.visitor, "#38bdf8", 16, "#fff"),
    })
      .setLngLat([visitor.longitude, visitor.latitude])
      .addTo(map)
    if (distanceKm(visitor, { latitude, longitude }) <= VISITOR_FRAME_MAX_KM) {
      const bounds = new mapboxgl.LngLatBounds([longitude, latitude], [longitude, latitude])
      bounds.extend([visitor.longitude, visitor.latitude])
      map.fitBounds(bounds, {
        padding: 60,
        maxZoom: 13,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500,
      })
    }
    return () => {
      marker.remove()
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
