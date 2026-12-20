"use client"

import { useMemo } from "react"
import { useTranslations } from "next-intl"
import type { UserLocationLabels } from "@/lib/map/user-location"

/** Stable labels for `addUserLocation`: a new object would rebuild the map on each render. */
export const useUserLocationLabels = (): UserLocationLabels => {
  const t = useTranslations()
  return useMemo(
    () => ({
      here: t("events.mapYouAreHere"),
      locate: t("events.mapLocate"),
      locating: t("events.locating"),
      errors: {
        geoNotSupported: t("filters.geoNotSupported"),
        geoDenied: t("filters.geoDenied"),
        geoUnavailable: t("filters.geoUnavailable"),
        geoTimeout: t("filters.geoTimeout"),
        geoError: t("filters.geoError"),
      },
    }),
    [t]
  )
}
