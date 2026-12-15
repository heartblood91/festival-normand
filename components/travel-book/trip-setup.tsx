"use client"

import { useId, useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, FIELD } from "@/lib/ui/classes"
import {
  DEFAULT_TRIP_PREFS,
  NAV_APPS,
  type NavApp,
  type TripPrefs,
} from "@/lib/travel-book/trip-prefs"
import type { StartPoint } from "@/lib/travel-book/start-point"
import { StartPointPicker } from "@/components/travel-book/start-point-picker"

export const NAV_APP_NAME = { google: "appGoogle", apple: "appApple", waze: "appWaze" } as const
const NAV_APP_HINT = {
  google: "appGoogleHint",
  apple: "appAppleHint",
  waze: "appWazeHint",
} as const

const QUESTION = "text-foreground font-sans text-lg font-semibold"
const CHOICE =
  "border-primary/15 flex min-h-11 cursor-pointer items-start gap-3 border-t py-3 first-of-type:border-t-0"
const RADIO = "accent-primary mt-0.5 size-5 shrink-0"

type TripSetupProps = {
  start: StartPoint | null
  onStartChange: (point: StartPoint | null) => void
  sendsStart: boolean
  onDone: (prefs: TripPrefs) => void
}

/** The three questions asked once, before the parcours shows its map. */
export const TripSetup = ({ start, onStartChange, sendsStart, onDone }: TripSetupProps) => {
  const t = useTranslations("travelBook")
  const titleId = useId()
  const name = useId()
  const [returnToStart, setReturnToStart] = useState(DEFAULT_TRIP_PREFS.returnToStart)
  const [navApp, setNavApp] = useState<NavApp>(DEFAULT_TRIP_PREFS.navApp)

  return (
    <section
      aria-labelledby={titleId}
      data-testid="trip-setup"
      className="border-primary/20 min-h-[60vh] border-b py-8 print:hidden"
    >
      <h2
        id={titleId}
        className="text-foreground font-display text-[1.375rem] leading-tight font-medium md:text-2xl"
      >
        {t("setupTitle")}
      </h2>
      <p className="text-ed-bone text-ev-body mt-2 max-w-[62ch]">{t("setupLede")}</p>

      <div className="mt-8 flex max-w-3xl flex-col gap-10">
        <StartPointPicker
          start={start}
          onChange={onStartChange}
          title={t("setupStart")}
          level="h3"
          framed={false}
          sendsStart={sendsStart}
        />

        <fieldset>
          <legend className={QUESTION}>{t("setupReturn")}</legend>
          {start ? (
            <div className="mt-2">
              {[true, false].map((value) => (
                <label key={String(value)} className={CHOICE}>
                  <input
                    type="radio"
                    name={`${name}-return`}
                    checked={returnToStart === value}
                    onChange={() => setReturnToStart(value)}
                    className={RADIO}
                  />
                  <span className="text-ed-bone text-ev-data">
                    {t(value ? "setupReturnYes" : "setupReturnNo")}
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <p className="text-ed-mute text-ev-meta mt-1">{t("setupReturnNeedsStart")}</p>
          )}
        </fieldset>

        <fieldset>
          <legend className={QUESTION}>{t("setupApp")}</legend>
          <div className="mt-2">
            {NAV_APPS.map((app) => (
              <label key={app} className={CHOICE}>
                <input
                  type="radio"
                  name={`${name}-app`}
                  checked={navApp === app}
                  onChange={() => setNavApp(app)}
                  // The hint describes the choice; it must not lengthen its name.
                  aria-labelledby={`${name}-${app}-name`}
                  aria-describedby={`${name}-${app}-hint`}
                  className={RADIO}
                />
                <span className="flex flex-col">
                  <span
                    id={`${name}-${app}-name`}
                    className="text-foreground text-ev-data font-medium"
                  >
                    {t(NAV_APP_NAME[app])}
                  </span>
                  <span id={`${name}-${app}-hint`} className="text-ed-mute text-ev-meta">
                    {t(NAV_APP_HINT[app])}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <button
        type="button"
        onClick={() => onDone({ returnToStart, navApp })}
        className={cn(BUTTON_PRIMARY, "mt-10")}
      >
        {t("setupDone")}
      </button>
    </section>
  )
}

type TripPrefsFieldsProps = {
  prefs: TripPrefs
  onChange: (prefs: TripPrefs) => void
  /** The return only means something with a start point. */
  hasStart: boolean
}

/** The setup answers, still changeable once the parcours shows. */
export const TripPrefsFields = ({ prefs, onChange, hasStart }: TripPrefsFieldsProps) => {
  const t = useTranslations("travelBook")
  const id = useId()
  const label = "text-ed-bone text-ev-label font-sans font-medium"
  const select = cn(FIELD, "min-h-11 w-auto max-w-full")

  return (
    <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:gap-6 print:hidden">
      {hasStart ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-return`} className={label}>
            {t("prefsReturn")}
          </label>
          <select
            id={`${id}-return`}
            value={prefs.returnToStart ? "yes" : "no"}
            onChange={(change) =>
              onChange({ ...prefs, returnToStart: change.target.value === "yes" })
            }
            className={select}
          >
            <option value="yes">{t("prefsReturnYes")}</option>
            <option value="no">{t("prefsReturnNo")}</option>
          </select>
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-app`} className={label}>
          {t("prefsApp")}
        </label>
        <select
          id={`${id}-app`}
          value={prefs.navApp}
          onChange={(change) => onChange({ ...prefs, navApp: change.target.value as NavApp })}
          className={select}
        >
          {NAV_APPS.map((app) => (
            <option key={app} value={app}>
              {t(NAV_APP_NAME[app])}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
