import { isInNormandyBounds, type Coordinates } from "@/lib/geo/normandy"

type Placed<T> = T & { latitude: number; longitude: number }

/** Events the map can pin: a real position (not 0,0) inside Normandy. */
export const placedEvents = <T extends Coordinates>(events: T[]): Placed<T>[] =>
  events.filter(
    (event): event is Placed<T> =>
      isInNormandyBounds(event) && (event.latitude !== 0 || event.longitude !== 0)
  )

/** West, south, east, north: the edges of the map's view. */
export type ViewBounds = [number, number, number, number]

/** Events whose pin lies inside the map's current view, in the order given. */
export const idsInView = <T extends { id: string; latitude: number; longitude: number }>(
  events: T[],
  [west, south, east, north]: ViewBounds
) =>
  events
    .filter(
      ({ latitude, longitude }) =>
        latitude >= south && latitude <= north && longitude >= west && longitude <= east
    )
    .map(({ id }) => id)
