import type { KeyboardEvent, RefObject } from "react"
import { X } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CONTAINER,
  HEADING_2,
  HEADING_3,
  ICON_BUTTON,
} from "@/lib/ui/classes"

export type CookieConsentValue = "accepted" | "refused"

type CookieBannerProps = {
  onAccept: () => void
  onRefuse: () => void
}

const CookieBanner = ({ onAccept, onRefuse }: CookieBannerProps) => {
  const t = useTranslations("cookies")

  return (
    <section
      className="border-primary/25 bg-ed-bg-deep fixed inset-x-0 bottom-0 z-[80] max-h-[50dvh] overflow-y-auto border-t py-4"
      aria-label={t("bannerAriaLabel")}
    >
      <div className={cn(CONTAINER, "md:flex md:items-center md:gap-6")}>
        <div>
          <h2 className={HEADING_3}>{t("title")}</h2>
          <p className="text-ed-bone text-ev-meta mt-1">{t("description")}</p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:mt-0 md:flex md:shrink-0">
          <button type="button" className={cn(BUTTON_PRIMARY, "cursor-pointer")} onClick={onAccept}>
            {t("accept")}
          </button>
          <button
            type="button"
            className={cn(BUTTON_SECONDARY, "cursor-pointer")}
            onClick={onRefuse}
          >
            {t("refuse")}
          </button>
        </div>
      </div>
    </section>
  )
}

type CookiePreferencesModalProps = {
  closeButtonRef: RefObject<HTMLButtonElement | null>
  modalRef: RefObject<HTMLDivElement | null>
  statsEnabled: boolean
  onClose: () => void
  onRefuse: () => void
  onSave: () => void
  onToggleStats: () => void
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
}

const CookiePreferencesModal = ({
  closeButtonRef,
  modalRef,
  statsEnabled,
  onClose,
  onRefuse,
  onSave,
  onToggleStats,
  onKeyDown,
}: CookiePreferencesModalProps) => {
  const t = useTranslations("cookies")

  return (
    <div
      className="bg-background/80 fixed inset-0 z-[90] flex items-center justify-center p-4"
      onClick={onClose}
      onKeyDown={onKeyDown}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-modal-title"
        className="bg-ed-bg-deep border-primary/25 max-h-[88dvh] w-full max-w-lg overflow-y-auto border p-5 md:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="cookie-modal-title" className={HEADING_2}>
            {t("modalTitle")}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className={cn(ICON_BUTTON, "cursor-pointer")}
            aria-label={t("close")}
            onClick={onClose}
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p className="text-ed-bone text-ev-meta mt-4">{t("modalDescription")}</p>

        <div className="border-primary/15 mt-6 flex items-start justify-between gap-4 border-t pt-5">
          <div>
            <h3 id="cookie-stats-title" className="text-foreground text-ev-data font-semibold">
              {t("statsTitle")}
            </h3>
            <p id="cookie-stats-description" className="text-ed-bone text-ev-meta mt-1">
              {t("statsDescription")}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={statsEnabled}
            aria-labelledby="cookie-stats-title"
            aria-describedby="cookie-stats-description"
            className={cn(
              "relative mt-1 h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors",
              statsEnabled ? "bg-primary" : "bg-ed-mute"
            )}
            onClick={onToggleStats}
          >
            <span
              className={cn(
                "bg-ed-bg-deep absolute top-1 left-0 size-5 rounded-full transition-transform",
                statsEnabled ? "translate-x-6" : "translate-x-1"
              )}
            />
          </button>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <button type="button" className={cn(BUTTON_PRIMARY, "cursor-pointer")} onClick={onSave}>
            {t("save")}
          </button>
          <button
            type="button"
            className={cn(BUTTON_SECONDARY, "cursor-pointer")}
            onClick={onRefuse}
          >
            {t("refuseAll")}
          </button>
        </div>
      </div>
    </div>
  )
}

export { CookieBanner, CookiePreferencesModal }
