"use client"

import { useEffect } from "react"
import { useTranslations } from "next-intl"
import { RefreshCcw } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { Marker } from "@/components/editorial/primitives"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/lib/ui/classes"

interface ErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

// Same editorial frame as the 404: rendered inside the public layout, header and footer stay.
const PublicError = ({ error, reset }: ErrorProps) => {
  const t = useTranslations("errorPage")

  useEffect(() => {
    console.error("Public page error:", error)
  }, [error])

  return (
    <div className="bg-background flex min-h-[70vh] items-center justify-center px-4 py-20 md:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <Marker className="mb-5">{t("marker")}</Marker>
        <h1 className="text-foreground font-display text-[clamp(2.5rem,8vw,5rem)] leading-[0.95] font-normal tracking-[-0.025em] italic">
          {t("title")}
        </h1>
        <p className="text-ed-bone text-ev-body mx-auto mt-7 max-w-xl">{t("text")}</p>
        {error.digest && (
          <p className="text-ed-mute text-ev-meta mt-4">{t("reference", { id: error.digest })}</p>
        )}
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className={cn(BUTTON_PRIMARY, "w-full cursor-pointer sm:w-auto")}
          >
            <RefreshCcw className="size-4" aria-hidden="true" />
            {t("retry")}
          </button>
          <Link href="/" className={cn(BUTTON_SECONDARY, "w-full sm:w-auto")}>
            {t("home")}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default PublicError
