"use client"

import dynamic from "next/dynamic"
import "maplibre-gl/dist/maplibre-gl.css"
import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"
import { MapBoundary } from "@/components/editorial/map-boundary"

const EventsMap = dynamic(
  () => import("./events-map").then((mod) => ({ default: mod.EventsMap })),
  {
    ssr: false,
    loading: () => <div className="bg-ed-bg-soft size-full" />,
  }
)

type EventsMapWrapperProps = ComponentProps<typeof EventsMap>

// The frame takes the requested size, so the placeholder and the map share it and the
// page does not jump when the MapLibre chunk arrives.
const EventsMapWrapper = ({
  className = "border-primary/20 h-[500px] w-full border md:h-[650px]",
  ...props
}: EventsMapWrapperProps) => (
  <div className={cn("overflow-hidden", className)}>
    <MapBoundary>
      <EventsMap {...props} className="size-full" />
    </MapBoundary>
  </div>
)

export { EventsMapWrapper }
