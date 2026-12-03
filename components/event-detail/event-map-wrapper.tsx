"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { MapBoundary } from "@/components/editorial/map-boundary"
import { MapConsentGate } from "@/components/editorial/map-consent"
import type { NeighbourEvent } from "@/lib/queries/events"

const PLACEHOLDER_CLASS = "bg-ed-bg-soft h-[300px] w-full md:h-[420px]"

const EventMap = dynamic(
  () => import("@/components/event-detail/event-map").then((m) => ({ default: m.EventMap })),
  {
    ssr: false,
    loading: () => <div className={`${PLACEHOLDER_CLASS} motion-safe:animate-pulse`} />,
  }
)

type EventMapWrapperProps = {
  latitude: number
  longitude: number
  title: string
  locale: string
  suggestions: NeighbourEvent[]
  neighbours: NeighbourEvent[]
  labels: { venue: string; visitor: string; map: string }
  visitor?: { latitude: number; longitude: number } | null
}

// Mapbox GL weighs seconds of main-thread work on a phone: it only loads as the map nears the viewport.
const LazyEventMap = (props: EventMapWrapperProps) => {
  const placeholder = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const node = placeholder.current
    if (!node) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        setNear(true)
      },
      { rootMargin: "400px 0px" }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return near ? (
    <EventMap {...props} />
  ) : (
    <div ref={placeholder} className={PLACEHOLDER_CLASS} data-testid="event-map-placeholder" />
  )
}

const EventMapWrapper = (props: EventMapWrapperProps) => (
  <MapBoundary>
    <MapConsentGate className={PLACEHOLDER_CLASS}>
      <LazyEventMap {...props} />
    </MapConsentGate>
  </MapBoundary>
)

export { EventMapWrapper }
