"use client"

import dynamic from "next/dynamic"
import "maplibre-gl/dist/maplibre-gl.css"
import { useMemo, useState, type ComponentProps } from "react"
import { useTranslations } from "next-intl"
import { LoaderCircle } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET } from "@/lib/ui/classes"
import { placedEvents } from "@/lib/map/placed-events"
import { MapBoundary } from "@/components/editorial/map-boundary"
import { MapEventsList } from "@/components/events/map-events-list"
import type { MapControls } from "./events-map"

const EventsMap = dynamic(
  () => import("./events-map").then((mod) => ({ default: mod.EventsMap })),
  {
    ssr: false,
    loading: () => <div className="bg-ed-bg-soft size-full" />,
  }
)

type EventsMapWrapperProps = Omit<
  ComponentProps<typeof EventsMap>,
  "onReady" | "onViewportChange"
> & {
  /** List the events inside the map's view under it, for keyboard and screen reader users. */
  keyboardList?: boolean
  /** Same programme as a list: offered while the map loads or when it cannot show. */
  listHref?: string
  /** Events matching the page's filters, pinned or not: tells how many the map leaves out. */
  total?: number
}

// The frame takes the requested size, so the placeholder and the map share it and the
// page does not jump when the MapLibre chunk arrives.
const EventsMapWrapper = ({
  className = "border-primary/20 h-[500px] w-full border md:h-[650px]",
  keyboardList = false,
  listHref,
  total,
  ...props
}: EventsMapWrapperProps) => {
  const t = useTranslations("events")
  const [controls, setControls] = useState<MapControls | null>(null)
  const [visibleIds, setVisibleIds] = useState<string[] | null>(null)
  const placed = useMemo(() => placedEvents(props.events), [props.events])
  const loading = controls === null && (placed.length > 0 || props.showWholeNormandy)
  const unplaced = total === undefined ? 0 : Math.max(0, total - placed.length)

  const listLink = listHref ? (
    <Link href={listHref} className={BUTTON_QUIET}>
      {t("mapShowList")}
    </Link>
  ) : null

  return (
    <>
      <div className={cn("relative overflow-hidden", className)}>
        <MapBoundary action={listLink}>
          <EventsMap
            {...props}
            className="size-full"
            onReady={setControls}
            onViewportChange={setVisibleIds}
          />
          {loading && (
            <div className="bg-ed-bg-soft absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
              <LoaderCircle
                className="text-primary size-6 motion-safe:animate-spin"
                aria-hidden="true"
              />
              <p role="status" className="text-ed-bone text-ev-body font-sans">
                {t("mapLoading")}
              </p>
              {listLink}
            </div>
          )}
        </MapBoundary>
      </div>
      {keyboardList && (
        <>
          {/* Mounted empty first, so the count is announced once the map is ready. */}
          <p role="status" className="sr-only">
            {controls && visibleIds ? t("mapVisible", { count: visibleIds.length }) : ""}
          </p>
          {controls && visibleIds && (
            <MapEventsList
              events={placed}
              visibleIds={visibleIds}
              onShow={controls.showEvent}
              onShowAll={controls.showAll}
            />
          )}
          {unplaced > 0 && (
            <p className="text-ed-mute text-ev-meta mt-3 flex flex-wrap items-center gap-x-3">
              {t("mapUnplaced", { count: unplaced })}
              {listLink}
            </p>
          )}
        </>
      )}
    </>
  )
}

export { EventsMapWrapper }
