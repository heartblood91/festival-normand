import Image from "next/image"
import { getTranslations } from "next-intl/server"
import { ExternalLink, HandHeart } from "lucide-react"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, HEADING_3 } from "@/lib/ui/classes"
import { isFundraisingImageUrl, isFundraisingUrl } from "@/lib/fundraising/fondation"

type FundraisingCalloutProps = {
  url: string | null
  title: string | null
  image: string | null
}

/** Call to donate to the Fondation du patrimoine collect attached to the event. */
export const FundraisingCallout = async ({ url, title, image }: FundraisingCalloutProps) => {
  // Re-checked here: an old row could predate the admin validation.
  if (!url || !isFundraisingUrl(url)) return null
  const t = await getTranslations("fundraising")
  const picture = image && isFundraisingImageUrl(image) ? image : null

  return (
    <section aria-labelledby="fundraising-title" className="flex flex-col gap-3">
      <p className="text-ed-mute text-ev-label flex items-center gap-2 font-medium">
        <HandHeart className="text-primary size-4" aria-hidden="true" />
        {t("marker")}
      </p>
      <h3 id="fundraising-title" className={HEADING_3}>
        {t("title")}
      </h3>
      {picture ? (
        <div className="relative aspect-[3/2] w-full max-w-xs overflow-hidden">
          {/* Decorative: the collect title is written next to it. */}
          <Image src={picture} alt="" fill sizes="320px" className="object-cover" />
        </div>
      ) : null}
      {title ? <p className="text-foreground text-ev-data font-medium">{title}</p> : null}
      <p className="text-ed-bone text-ev-meta">{t("lede")}</p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(BUTTON_PRIMARY, "self-start")}
      >
        {t("cta")}
        <ExternalLink className="size-5" aria-hidden="true" />
        <span className="sr-only"> {t("newTab")}</span>
      </a>
    </section>
  )
}
