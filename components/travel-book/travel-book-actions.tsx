"use client"

import { useId, useState, useSyncExternalStore } from "react"
import { useLocale, useTranslations } from "next-intl"
import { Copy, Mail, MapPinPlus, Printer, Share2 } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_QUIET, BUTTON_SECONDARY, FIELD } from "@/lib/ui/classes"
import { MAX_STOPS, MAX_STOPS_PER_DAY, type IncomingStop } from "@/lib/travel-book/favorites"
import { SHARE_MAX_STOPS, buildShareUrl } from "@/lib/travel-book/share-url"
import { useFavorites } from "@/lib/travel-book/use-favorites"

const noop = () => () => {}

export const PrintButton = () => {
  const t = useTranslations("travelBook")
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={cn(BUTTON_SECONDARY, "w-full sm:w-auto")}
    >
      <Printer className="size-5" aria-hidden="true" />
      {t("print")}
    </button>
  )
}

/** Share disclosure: the link carries public event ids only, nothing is stored on the server. */
export const ShareTravelBook = ({ eventIds }: { eventIds: string[] }) => {
  const t = useTranslations("travelBook")
  const locale = useLocale()
  const panelId = useId()
  const inputId = useId()
  const hintId = useId()
  const [open, setOpen] = useState(false)
  const [copyMessage, setCopyMessage] = useState("")
  const canShare = useSyncExternalStore(
    noop,
    () => typeof navigator.share === "function",
    () => false
  )

  // Only computed once the panel is open, which can only happen in the browser.
  const url = open ? buildShareUrl(window.location.origin, locale, eventIds) : ""
  const mailto = `mailto:?subject=${encodeURIComponent(t("emailSubject"))}&body=${encodeURIComponent(t("emailBody", { url }))}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopyMessage(t("copied"))
    } catch {
      setCopyMessage(t("copyFailed"))
    }
  }

  const shareNatively = () => {
    // A rejection only means the visitor closed the share sheet.
    navigator.share({ title: t("emailSubject"), url }).catch(() => undefined)
  }

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={cn(BUTTON_PRIMARY, "w-full sm:w-auto")}
      >
        <Share2 className="size-5" aria-hidden="true" />
        {t("share")}
      </button>
      {open ? (
        <div id={panelId} className="order-last basis-full pt-2">
          <label
            htmlFor={inputId}
            className="text-foreground text-ev-meta mb-2 block font-semibold"
          >
            {t("shareLabel")}
          </label>
          <div className="flex flex-col gap-3 md:flex-row">
            <input
              id={inputId}
              readOnly
              value={url}
              onFocus={(event) => event.currentTarget.select()}
              aria-describedby={hintId}
              className={cn(FIELD, "font-mono md:flex-1")}
            />
            <button type="button" onClick={copy} className={BUTTON_SECONDARY}>
              <Copy className="size-5" aria-hidden="true" />
              {t("copy")}
            </button>
          </div>
          <p id={hintId} className="text-ed-mute text-ev-label mt-2">
            {t("shareReady")}
            {eventIds.length > SHARE_MAX_STOPS
              ? ` ${t("shareCapped", { max: SHARE_MAX_STOPS })}`
              : null}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-6">
            <a href={mailto} className={BUTTON_QUIET}>
              <Mail className="size-5" aria-hidden="true" />
              {t("email")}
            </a>
            {canShare ? (
              <button type="button" onClick={shareNatively} className={BUTTON_QUIET}>
                <Share2 className="size-5" aria-hidden="true" />
                {t("shareNative")}
              </button>
            ) : null}
          </div>
          <p role="status" className="text-ed-bone text-ev-meta mt-2 min-h-6">
            {copyMessage}
          </p>
        </div>
      ) : null}
    </>
  )
}

/** Shared view: copies the shared stops into this browser's parcours. */
export const ImportTravelBook = ({ stops }: { stops: IncomingStop[] }) => {
  const t = useTranslations("travelBook")
  const { addMany } = useFavorites()
  const [message, setMessage] = useState("")

  const importAll = () => {
    const { added, skipped, skippedDay, persisted } = addMany(stops)
    const parts = [
      added > 0 ? t("importedAdded", { count: added }) : null,
      added > 0 && !persisted ? t("notPersisted") : null,
      skipped > 0 ? t("importedFull", { count: skipped, max: MAX_STOPS }) : null,
      skippedDay > 0 ? t("importedDayFull", { count: skippedDay, max: MAX_STOPS_PER_DAY }) : null,
    ].filter(Boolean)
    setMessage(parts.length > 0 ? parts.join(" ") : t("importedAlready"))
  }

  return (
    <>
      <button type="button" onClick={importAll} className={cn(BUTTON_PRIMARY, "w-full sm:w-auto")}>
        <MapPinPlus className="size-5" aria-hidden="true" />
        {t("importAll")}
      </button>
      <div className="order-last basis-full">
        <p role="status" className="text-ed-bone text-ev-meta min-h-6">
          {message}
        </p>
        {message ? (
          <Link href="/parcours" className={BUTTON_QUIET}>
            {t("openMine")}
          </Link>
        ) : null}
      </div>
    </>
  )
}
