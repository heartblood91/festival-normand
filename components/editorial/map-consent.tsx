"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { MapPinned } from "lucide-react"
import { consentRecord, readConsent, safeStorage } from "@/lib/consent/storage"
import { BUTTON_SECONDARY } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

const STORAGE_KEY = "pierres-en-lumieres-map-consent"
// Tells the other maps of the page that the visitor said yes.
const ALLOW_EVENT = "pel:map-consent"
const VALUES = ["accepted"] as const

const useMapConsent = () => {
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    setAllowed(readConsent(safeStorage.get(STORAGE_KEY), VALUES) === "accepted")
    const onAllow = () => setAllowed(true)
    window.addEventListener(ALLOW_EVENT, onAllow)
    return () => window.removeEventListener(ALLOW_EVENT, onAllow)
  }, [])

  const allow = () => {
    safeStorage.set(STORAGE_KEY, consentRecord("accepted"))
    window.dispatchEvent(new Event(ALLOW_EVENT))
  }

  return { allowed, allow }
}

type MapConsentGateProps = { children: ReactNode; className?: string }

/**
 * Mapbox serves the tiles and collects usage data: nothing reaches it before the
 * visitor asks for a map. The choice holds for every map for six months.
 */
export const MapConsentGate = ({ children, className }: MapConsentGateProps) => {
  const t = useTranslations("a11y")
  const { allowed, allow } = useMapConsent()
  const frame = useRef<HTMLDivElement>(null)
  const [asked, setAsked] = useState(false)

  // The button disappears with the click: focus moves to the map that replaces it.
  useEffect(() => {
    if (asked && allowed) frame.current?.focus()
  }, [asked, allowed])

  if (allowed) {
    return (
      <div ref={frame} tabIndex={-1} className="size-full outline-none">
        {children}
      </div>
    )
  }

  return (
    <div
      className={cn(
        "bg-ed-bg-soft flex flex-col items-center justify-center gap-4 px-4 py-8 text-center",
        className
      )}
      data-testid="map-consent"
    >
      <p className="text-ed-bone text-ev-body max-w-md">{t("mapConsent")}</p>
      <button
        type="button"
        onClick={() => {
          setAsked(true)
          allow()
        }}
        className={BUTTON_SECONDARY}
      >
        <MapPinned className="size-5" aria-hidden="true" />
        {t("mapShow")}
      </button>
    </div>
  )
}
