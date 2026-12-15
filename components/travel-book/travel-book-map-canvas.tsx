"use client"

import { useEffect, useEffectEvent, useRef } from "react"
import maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { useLocale, useTranslations } from "next-intl"
import { mapLocale } from "@/lib/map/map-locale"
import { MAP_STYLE, setupMapLabels } from "@/lib/map/style"
import { MAP_COLORS } from "@/lib/map/colors"
import { buildMarker, buildStartMarker, popupHtml } from "@/lib/map/markers"
import { popupOffsets, spreadOffsets } from "@/lib/map/spread"
import type { LngLat } from "@/lib/routing/osrm"

export type MapStop = {
  id: string
  number: number
  title: string
  city: string | null
  slug: string
  latitude: number
  longitude: number
}

/** `label` names the marker for screen readers: departure only, or departure and return. */
export type MapStart = { name: string; label: string; latitude: number; longitude: number }

export type MapPath = { path: LngLat[]; back: boolean }

type TravelBookMapCanvasProps = {
  stops: MapStop[]
  start: MapStart | null
  /** Theoretical road traces of the day; empty without road times. */
  paths: MapPath[]
}

const ROUTE_SOURCE = "parcours-route"

const routeData = (paths: MapPath[]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: paths
    .filter(({ path }) => path.length > 1)
    .map(({ path, back }) => ({
      type: "Feature",
      properties: { back },
      geometry: { type: "LineString", coordinates: path },
    })),
})

/** Road lines under the markers: amber for the drives, dashed for the way back. */
const addRouteLayers = (map: maplibregl.Map) => {
  map.addSource(ROUTE_SOURCE, { type: "geojson", data: routeData([]) })
  map.addLayer({
    id: `${ROUTE_SOURCE}-casing`,
    type: "line",
    source: ROUTE_SOURCE,
    layout: { "line-join": "round", "line-cap": "round" },
    paint: { "line-color": MAP_COLORS.ink, "line-width": 7, "line-opacity": 0.8 },
  })
  map.addLayer({
    id: `${ROUTE_SOURCE}-line`,
    type: "line",
    source: ROUTE_SOURCE,
    filter: ["==", ["get", "back"], false],
    layout: { "line-join": "round", "line-cap": "round" },
    paint: { "line-color": MAP_COLORS.amber, "line-width": 4 },
  })
  map.addLayer({
    id: `${ROUTE_SOURCE}-back`,
    type: "line",
    source: ROUTE_SOURCE,
    filter: ["==", ["get", "back"], true],
    layout: { "line-join": "round" },
    paint: { "line-color": MAP_COLORS.visitor, "line-width": 3.5, "line-dasharray": [2, 1.5] },
  })
}

const samePlace = (stop: MapStop) => `${stop.latitude.toFixed(5)},${stop.longitude.toFixed(5)}`

type PlacedMarker = { marker: maplibregl.Marker; popup: maplibregl.Popup; popupRadius: number }

const placeMarker = (
  map: maplibregl.Map,
  element: HTMLElement,
  [longitude, latitude]: LngLat,
  popupRadius: number,
  html: string
): PlacedMarker => {
  const popup = new maplibregl.Popup({ offset: popupRadius, closeButton: false }).setHTML(html)
  const marker = new maplibregl.Marker({ element })
    .setLngLat([longitude, latitude])
    .setPopup(popup)
    .addTo(map)
  return { marker, popup, popupRadius }
}

/** Sets apart the pins the current zoom draws on top of each other, popups included. */
const spreadMarkers = (map: maplibregl.Map, placed: PlacedMarker[]) => {
  const offsets = spreadOffsets(
    placed.map(({ marker }) => {
      const { x, y } = map.project(marker.getLngLat())
      return { x, y, width: marker.getElement().offsetWidth }
    })
  )
  placed.forEach(({ marker, popup, popupRadius }, index) => {
    marker.setOffset(offsets[index])
    popup.setOffset(popupOffsets(popupRadius, offsets[index]))
  })
}

// Titles come from editors and Tourinsoft: popupHtml escapes them.
export const TravelBookMapCanvas = ({ stops, start, paths }: TravelBookMapCanvasProps) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstance = useRef<maplibregl.Map | null>(null)
  // Rebuild only when the stops or the start point change, not on every render of the page.
  const key = [
    ...stops.map((stop) => `${stop.id}:${stop.number}`),
    start ? `${start.latitude},${start.longitude},${start.label}` : "",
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
    map.once("style.load", () => {
      setupMapLabels(map, locale)
      addRouteLayers(map)
      // The road times may have come while the style loaded.
      showPaths(map)
    })

    const placed: PlacedMarker[] = []
    // Added first: the keyboard meets the start before stop 1, and a stop next to it is set
    // to its right.
    if (start) {
      placed.push(
        placeMarker(
          map,
          buildStartMarker(start.label),
          [start.longitude, start.latitude],
          22,
          popupHtml(t("startTitle"), start.name)
        )
      )
    }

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
      placed.push(
        placeMarker(
          map,
          buildMarker(
            group.map((stop) => stop.title).join(" ; "),
            MAP_COLORS.amber,
            size,
            MAP_COLORS.cream,
            label
          ),
          [first.longitude, first.latitude],
          size / 2 + 6,
          popup
        )
      )
    }

    if (pins.size + (start ? 1 : 0) > 1) {
      const bounds = new maplibregl.LngLatBounds()
      current.forEach((stop) => bounds.extend([stop.longitude, stop.latitude]))
      if (start) bounds.extend([start.longitude, start.latitude])
      // Room for the zoom buttons (top right) and the credits (bottom, two lines on phones).
      map.fitBounds(bounds, {
        padding: { top: 40, right: 56, bottom: 72, left: 40 },
        maxZoom: 12,
        duration: 0,
      })
    }
    spreadMarkers(map, placed)
    map.on("zoom", () => spreadMarkers(map, placed))
    return map
  })

  useEffect(() => {
    if (!mapRef.current) return
    const map = createMap(mapRef.current)
    mapInstance.current = map
    return () => {
      mapInstance.current = null
      map.remove()
    }
  }, [key, locale])

  // Road times come after the map: only the lines change, the map keeps its view.
  const pathsKey = paths
    .map(({ path, back }) => `${back}:${path.length}:${path[0] ?? ""}`)
    .join(";")
  const showPaths = useEffectEvent((map: maplibregl.Map | null) => {
    const source = map?.getSource<maplibregl.GeoJSONSource>(ROUTE_SOURCE)
    source?.setData(routeData(paths))
  })
  useEffect(() => {
    showPaths(mapInstance.current)
  }, [pathsKey, key])

  return (
    <div
      ref={mapRef}
      className="border-primary/20 h-[300px] w-full border md:h-[420px] lg:h-[min(540px,calc(100vh-var(--header-offset)-12rem))]"
    />
  )
}
