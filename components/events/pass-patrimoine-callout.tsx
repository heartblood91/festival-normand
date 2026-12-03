import { getTranslations } from "next-intl/server"
import { ExternalLink, Ticket } from "lucide-react"
import { cn } from "@/lib/utils"
import { BUTTON_SECONDARY, HEADING_3 } from "@/lib/ui/classes"
import { eventPassPage, withPassUtm } from "@/lib/pass-patrimoine/url"

type PassPatrimoineCalloutProps = {
  url: string | null
  /** Master switch from the site settings. */
  enabled: boolean
}

/** "Accessible avec le Pass Patrimoine" row on the event page, linking to the site's pass page. */
export const PassPatrimoineCallout = async ({ url, enabled }: PassPatrimoineCalloutProps) => {
  // Re-checked here: an old row could predate the admin validation.
  const page = eventPassPage(url, enabled)
  if (!page) return null
  const t = await getTranslations("passPatrimoine")

  return (
    <section
      aria-labelledby="pass-patrimoine-title"
      data-testid="pass-patrimoine-callout"
      className="flex flex-col gap-3"
    >
      <p className="text-ed-mute text-ev-label flex items-center gap-2 font-medium">
        <Ticket className="text-primary size-4" aria-hidden="true" />
        {t("marker")}
      </p>
      <h3 id="pass-patrimoine-title" className={HEADING_3}>
        {t("title")}
      </h3>
      <p className="text-ed-bone text-ev-meta">{t("lede")}</p>
      <p className="text-ed-mute text-ev-label">{t("note")}</p>
      <a
        href={withPassUtm(page)}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(BUTTON_SECONDARY, "self-start")}
      >
        {t("cta")}
        <ExternalLink className="size-5" aria-hidden="true" />
        <span className="sr-only"> {t("newTab")}</span>
      </a>
    </section>
  )
}
