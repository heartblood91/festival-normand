import { getTranslations } from "next-intl/server"
import { ArrowRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { BUTTON_QUIET } from "@/lib/ui/classes"
import { Section } from "@/components/editorial/section"
import { GalleryGrid } from "@/components/gallery/gallery-grid"
import type { PublicGalleryPhoto } from "@/lib/queries/gallery"

type GalleryStripProps = {
  year: number
  /** Whether the year is the gallery's latest, reachable at /retour-en-images. */
  latest: boolean
  photos: PublicGalleryPhoto[]
}

const GalleryStrip = async ({ year, latest, photos }: GalleryStripProps) => {
  if (photos.length === 0) return null
  const t = await getTranslations("gallery")

  return (
    <Section
      id="galerie"
      title={t("homeTitle", { year })}
      action={
        <Link
          href={latest ? "/retour-en-images" : `/retour-en-images/${year}`}
          className={BUTTON_QUIET}
        >
          {t("homeLink")}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      }
    >
      <GalleryGrid photos={photos} />
    </Section>
  )
}

export { GalleryStrip }
