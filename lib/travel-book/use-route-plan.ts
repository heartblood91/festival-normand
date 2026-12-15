"use client"

import { useEffect, useState } from "react"
import { planRoutes, type DayRoute, type RoutePlanResult } from "@/lib/actions/route-plan"

export type RouteRequest = {
  start: { latitude: number; longitude: number } | null
  returnToStart: boolean
  /** Located stop ids of each day, in the parcours order. */
  days: string[][]
}

export type RoutePlanState =
  | { status: "idle" | "loading" | "off" | "unavailable" }
  | { status: "ready"; days: (DayRoute | null)[] }

// Answers come back in this order; a quick second change must not send a burst of requests.
const DEBOUNCE_MS = 300

const toState = (result: RoutePlanResult | null): RoutePlanState =>
  !result
    ? { status: "unavailable" }
    : result.status === "ok"
      ? { status: "ready", days: result.days }
      : { status: result.status === "off" ? "off" : "unavailable" }

/** Road legs of the parcours, asked again whenever the stops, the start or the return change. */
export const useRoutePlan = (request: RouteRequest | null): RoutePlanState => {
  const key = request ? JSON.stringify(request) : null
  const [answer, setAnswer] = useState<{ key: string; state: RoutePlanState } | null>(null)

  useEffect(() => {
    if (!key) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      planRoutes(JSON.parse(key) as RouteRequest)
        .then((result) => {
          if (!cancelled) setAnswer({ key, state: toState(result) })
        })
        .catch(() => {
          if (!cancelled) setAnswer({ key, state: toState(null) })
        })
    }, DEBOUNCE_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [key])

  if (!key) return { status: "idle" }
  return answer?.key === key ? answer.state : { status: "loading" }
}
