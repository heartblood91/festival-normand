"use client"

import { createLocalStore } from "@/lib/storage/local-store"
import { START_POINT_STORAGE_KEY, parseStartPoint } from "@/lib/travel-book/start-point"

// Separate from the stops' change event: the header badge must not pulse for a start point.
const useStartPointStore = createLocalStore(
  START_POINT_STORAGE_KEY,
  parseStartPoint,
  "pel:travel-book-start-change"
)

/** The parcours' start point, kept in this browser; only the road times send it, rounded. */
export const useStartPoint = () => {
  const [start, setStart] = useStartPointStore()
  return { start, setStart }
}
