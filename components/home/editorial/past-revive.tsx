import { getTranslations } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/lib/ui/classes"
import { Section } from "@/components/editorial/section"

type PastReviveProps = {
  year: number
  /** Render the gallery CTA only when there is gallery content to link to. */
  hasGallery?: boolean
  /** Render the replays CTA only when there are mapping replays available. */
  hasReplays?: boolean
}

const PastRevive = async ({ year, hasGallery = false, hasReplays = false }: PastReviveProps) => {
  const t = await getTranslations()

  return (
    <Section
      id="edition-passee"
      title={t("editorial.past.title", { year })}
      lede={t("editorial.past.text")}
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        {hasGallery ? (
          <Link href="/retour-en-images" className={BUTTON_PRIMARY}>
            {t("editorial.past.gallery", { year })}
          </Link>
        ) : null}
        {hasReplays ? (
          <Link href="/actualites" className={BUTTON_SECONDARY}>
            {t("editorial.past.replays")}
          </Link>
        ) : null}
        <Link href="/evenements" className={BUTTON_SECONDARY}>
          {t("editorial.discoverProgramme")}
        </Link>
      </div>
    </Section>
  )
}

export { PastRevive }
