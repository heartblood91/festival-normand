"use client"

import { useEffect, useRef, useCallback } from "react"
import { useLocale, useTranslations } from "next-intl"
import mapboxgl from "mapbox-gl"
import "mapbox-gl/dist/mapbox-gl.css"
import { mapboxLocale } from "@/lib/map/mapbox-locale"
import { formatEventDate } from "@/lib/utils/format-date"
import type { MapEventItem } from "@/lib/queries/events"
import { isInNormandyBounds, NORMANDY_LNG_LAT_BOUNDS } from "@/lib/geo/normandy"
import { formatCity } from "@/lib/text/title-case"
import { Notice } from "@/components/editorial/notice"

// Mapbox paints on a canvas and popups are raw HTML: the site tokens are repeated here.
const MAP_COLORS = {
  amber: "#f0904a",
  ink: "#0f172a",
  cream: "#f4ebd9",
  bone: "#dcd4be",
  panel: "#121a30",
  panelBorder: "rgba(240,144,74,.35)",
}

type EventsMapProps = {
  events: MapEventItem[]
  /** Frame the whole region instead of zooming on the events. */
  showWholeNormandy?: boolean
  /** Require ctrl/⌘ + scroll to zoom, so the page keeps scrolling over the map. */
  cooperativeGestures?: boolean
  className?: string
}

const escapeHtml = (str: string): string =>
  str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/** Rasterizes each marker image once; markers that fail to load fall back to a pin. */
const loadMarkers = async (map: mapboxgl.Map, urls: string[]): Promise<Set<string>> => {
  const loaded = await Promise.all(
    urls.map(async (url) => {
      try {
        const img = new Image(64, 80)
        img.crossOrigin = "anonymous"
        img.src = url
        await img.decode()
        if (!map.hasImage(url)) map.addImage(url, img, { pixelRatio: 2 })
        return url
      } catch {
        return null
      }
    })
  )
  return new Set(loaded.filter((url): url is string => url !== null))
}

const EventsMap = ({
  events,
  showWholeNormandy = false,
  cooperativeGestures = false,
  className = "border-primary/20 h-[500px] w-full border md:h-[650px]",
}: EventsMapProps) => {
  const locale = useLocale()
  const t = useTranslations()
  const mapContainer = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)

  const validEvents = events.filter(
    (e) =>
      e.latitude !== null &&
      e.longitude !== null &&
      (e.latitude !== 0 || e.longitude !== 0) &&
      isInNormandyBounds(e)
  )

  const initMap = useCallback(() => {
    if (!mapContainer.current || mapRef.current) return

    mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || ""

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [-0.5, 48.8],
      zoom: 7,
      scrollZoom: true,
      cooperativeGestures,
      attributionControl: true,
      locale: mapboxLocale(locale),
      language: locale,
    })

    map.addControl(new mapboxgl.NavigationControl(), "top-right")

    map.on("load", async () => {
      const markers = await loadMarkers(map, [
        ...new Set(validEvents.flatMap((event) => (event.pin.marker ? [event.pin.marker] : []))),
      ])
      // The component may have unmounted while the images loaded.
      if (mapRef.current !== map) return
      const geojson: GeoJSON.FeatureCollection = {
        type: "FeatureCollection",
        features: validEvents.map((event) => ({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [event.longitude!, event.latitude!],
          },
          properties: {
            id: event.id,
            title: event.title,
            slug: event.slug,
            category: event.category,
            categoryLabel: t(`categories.${event.category}`),
            city: event.city ? formatCity(event.city) : "",
            dateStart: event.dateStart ? formatEventDate(event.dateStart, locale) : "",
            timeStart: event.timeStart?.slice(0, 5) || "",
            pinColor: event.pin.color,
            ...(event.pin.marker && markers.has(event.pin.marker)
              ? { pinMarker: event.pin.marker }
              : {}),
          },
        })),
      }

      map.addSource("events", {
        type: "geojson",
        data: geojson,
        cluster: true,
        clusterMaxZoom: 12,
        clusterRadius: 60,
        generateId: true,
      })

      // Cluster circles — amber with count
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "events",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": MAP_COLORS.amber,
          "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 50, 26, 100, 32],
          "circle-stroke-color": MAP_COLORS.cream,
          "circle-stroke-width": 2,
          "circle-opacity": 1,
        },
      })

      // Cluster count text
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "events",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Open Sans Bold", "Arial Unicode MS Bold"],
          "text-size": 14,
        },
        paint: {
          "text-color": MAP_COLORS.ink,
        },
      })

      // Individual markers — pins in the colour of the event's theme (amber by default)
      // Amber glow under the hovered pin (feature-state, no animation)
      map.addLayer({
        id: "unclustered-halo",
        type: "circle",
        source: "events",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": MAP_COLORS.amber,
          "circle-radius": 20,
          "circle-blur": 0.8,
          "circle-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.6, 0],
        },
      })

      map.addLayer({
        id: "unclustered-point",
        type: "circle",
        source: "events",
        filter: ["all", ["!", ["has", "point_count"]], ["!", ["has", "pinMarker"]]],
        paint: {
          "circle-color": ["get", "pinColor"],
          "circle-radius": ["case", ["boolean", ["feature-state", "hover"], false], 11, 8],
          "circle-stroke-color": MAP_COLORS.cream,
          "circle-stroke-width": 2,
          "circle-opacity": 1,
        },
      })

      // Themed events with a custom marker image (e.g. Millennium)
      map.addLayer({
        id: "themed-point",
        type: "symbol",
        source: "events",
        filter: ["all", ["!", ["has", "point_count"]], ["has", "pinMarker"]],
        layout: {
          "icon-image": ["get", "pinMarker"],
          "icon-anchor": "bottom",
          "icon-allow-overlap": true,
        },
      })

      // Fit bounds to all events
      if (showWholeNormandy) {
        map.fitBounds(NORMANDY_LNG_LAT_BOUNDS, { padding: 20, duration: 0 })
      } else if (validEvents.length > 0) {
        const bounds = new mapboxgl.LngLatBounds()
        validEvents.forEach((e) => bounds.extend([e.longitude!, e.latitude!]))
        const narrow = (mapContainer.current?.clientWidth ?? 0) < 640
        map.fitBounds(bounds, { padding: narrow ? 24 : 60, maxZoom: 12 })
      }

      // Click on cluster → zoom in
      map.on("click", "clusters", (e) => {
        const features = map.queryRenderedFeatures(e.point, { layers: ["clusters"] })
        if (!features.length) return
        const clusterId = features[0].properties?.cluster_id
        const source = map.getSource("events") as mapboxgl.GeoJSONSource
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err || zoom === null || zoom === undefined) return
          map.easeTo({
            center: (features[0].geometry as GeoJSON.Point).coordinates as [number, number],
            zoom,
          })
        })
      })

      // Click on individual marker → rich popup
      const openPopup = (e: mapboxgl.MapLayerMouseEvent) => {
        const feature = e.features?.[0]
        if (!feature) return

        const props = feature.properties as Record<string, string>
        const coords = (feature.geometry as GeoJSON.Point).coordinates.slice() as [number, number]

        const meta = [props.categoryLabel, props.city, props.dateStart, props.timeStart].filter(
          Boolean
        )
        const { amber, cream, bone, panel, panelBorder } = MAP_COLORS

        new mapboxgl.Popup({
          offset: 15,
          closeButton: true,
          closeOnClick: true,
          maxWidth: "280px",
          className: "pel-popup",
        })
          .setLngLat(coords)
          .setHTML(
            `<div style="background:${panel};border:1px solid ${panelBorder};padding:14px 16px 8px;font-family:var(--font-sans),Inter,sans-serif;">
              <h3 style="font-size:15px;font-weight:600;line-height:1.35;margin:0 24px 6px 0;color:${cream};">${escapeHtml(props.title)}</h3>
              <p style="font-size:13px;line-height:1.5;margin:0;color:${bone};">${meta.map(escapeHtml).join(" · ")}</p>
              <a href="/${locale}/evenement/${escapeHtml(props.slug)}" style="display:inline-flex;align-items:center;min-height:44px;font-size:15px;font-weight:600;color:${amber};text-underline-offset:4px;">${escapeHtml(t("events.viewEvent"))}</a>
            </div>`
          )
          .addTo(map)
      }
      map.on("click", "unclustered-point", openPopup)
      map.on("click", "themed-point", openPopup)

      // Cursor pointer on hover
      map.on("mouseenter", "clusters", () => {
        map.getCanvas().style.cursor = "pointer"
      })
      map.on("mouseleave", "clusters", () => {
        map.getCanvas().style.cursor = ""
      })
      let hovered: string | number | undefined
      const setHover = (id: string | number | undefined) => {
        if (hovered !== undefined)
          map.setFeatureState({ source: "events", id: hovered }, { hover: false })
        hovered = id
        if (id !== undefined) map.setFeatureState({ source: "events", id }, { hover: true })
      }
      for (const layer of ["unclustered-point", "themed-point"]) {
        map.on("mousemove", layer, (e) => {
          map.getCanvas().style.cursor = "pointer"
          setHover(e.features?.[0]?.id)
        })
        map.on("mouseleave", layer, () => {
          map.getCanvas().style.cursor = ""
          setHover(undefined)
        })
      }
    })

    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [validEvents, locale, t, showWholeNormandy, cooperativeGestures])

  useEffect(() => {
    const cleanup = initMap()
    return cleanup
  }, [initMap])

  if (validEvents.length === 0 && !showWholeNormandy) {
    return <Notice role="status">{t("a11y.noGpsEvents")}</Notice>
  }

  return (
    <>
      <div
        ref={mapContainer}
        className={className}
        role="region"
        aria-label={t("a11y.mapDescription")}
      />
      <p className="sr-only">{t("a11y.mapSrOnly")}</p>
    </>
  )
}

export { EventsMap }
