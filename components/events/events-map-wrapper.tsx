"use client"

import dynamic from "next/dynamic"
import "mapbox-gl/dist/mapbox-gl.css"
import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"
import { hasMapboxToken } from "@/lib/map/token"
import { MapBoundary, MapUnavailable } from "@/components/editorial/map-boundary"
import { MapConsentGate } from "@/components/editorial/map-consent"

const EventsMap = dynamic(
  () => import("./events-map").then((mod) => ({ default: mod.EventsMap })),
  {
    ssr: false,
    loading: () => <div className="bg-ed-bg-soft size-full" />,
  }
)

type EventsMapWrapperProps = ComponentProps<typeof EventsMap>

// The frame takes the requested size, so the placeholder and the map share it and the
// page does not jump when the Mapbox chunk arrives.
const EventsMapWrapper = ({
  className = "border-primary/20 h-[500px] w-full border md:h-[650px]",
  ...props
}: EventsMapWrapperProps) =>
  hasMapboxToken() ? (
    <div className={cn("overflow-hidden", className)}>
      <MapBoundary>
        <MapConsentGate className="size-full">
          <EventsMap {...props} className="size-full" />
        </MapConsentGate>
      </MapBoundary>
    </div>
  ) : (
    <MapUnavailable />
  )

export { EventsMapWrapper }
