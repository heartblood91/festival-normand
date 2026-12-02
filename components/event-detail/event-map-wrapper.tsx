"use client"

import dynamic from "next/dynamic"
import { MapBoundary } from "@/components/editorial/map-boundary"
import type { NeighbourEvent } from "@/lib/queries/events"

const EventMap = dynamic(
  () => import("@/components/event-detail/event-map").then((m) => ({ default: m.EventMap })),
  {
    ssr: false,
    loading: () => (
      <div className="bg-ed-bg-soft h-[300px] w-full motion-safe:animate-pulse md:h-[420px]" />
    ),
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

const EventMapWrapper = (props: EventMapWrapperProps) => (
  <MapBoundary>
    <EventMap {...props} />
  </MapBoundary>
)

export { EventMapWrapper }
