"use server"

import { getTravelBookEvents } from "@/lib/queries/travel-book"
import { toLocale } from "@/lib/i18n/config"

// Public visitor action (no login): it only reads published events, so no requireRole guard applies.

export const loadTravelBook = async (ids: unknown, locale: unknown) =>
  Array.isArray(ids) ? getTravelBookEvents(ids, toLocale(locale)) : []
