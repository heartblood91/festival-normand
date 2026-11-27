import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import { PageHeader } from "@/components/editorial/page-header"
import { GalleryGrid } from "@/components/gallery/gallery-grid"
import { getGalleryPhotos, getGalleryYears } from "@/lib/queries/gallery"
import type { Locale } from "@/lib/i18n/config"
import { cn } from "@/lib/utils"
import { CHIP, CHIP_SELECTED, CONTAINER, HEADING_2 } from "@/lib/ui/classes"

export const revalidate = 86400

type GalleryPageProps = {
  params: Promise<{ locale: string; annee?: string[] }>
}

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pierresenlumieres.fr"

/** The requested edition, or the latest one; null when the URL names no gallery year. */
const resolveYear = async (annee?: string[]) => {
  const years = await getGalleryYears()
  if (!annee?.length) return { years, year: years[0] ?? null }
  const requested = Number(annee[0])
  return { years, year: annee.length === 1 && years.includes(requested) ? requested : null }
}

export const generateMetadata = async ({ params }: GalleryPageProps): Promise<Metadata> => {
  const { locale, annee } = (await params) as { locale: Locale; annee?: string[] }
  const t = await getTranslations({ locale, namespace: "gallery" })
  const { year } = await resolveYear(annee)
  // Without its own alternates the page would inherit the layout's, which point home.
  const path = `/retour-en-images${annee?.length ? `/${annee[0]}` : ""}`
  return {
    title: year ? `${t("title")} — ${t("yearTitle", { year })}` : t("title"),
    description: t("intro"),
    alternates: {
      languages: { fr: `${BASE_URL}/fr${path}`, en: `${BASE_URL}/en${path}` },
    },
  }
}

const GalleryPage = async ({ params }: GalleryPageProps) => {
  const { locale, annee } = (await params) as { locale: Locale; annee?: string[] }
  const { years, year } = await resolveYear(annee)
  if (year === null) notFound()
  const [photos, t] = await Promise.all([
    getGalleryPhotos(year, locale),
    getTranslations({ locale, namespace: "gallery" }),
  ])

  return (
    <div>
      <PageHeader title={t("title")} lede={t("intro")}>
        {years.length > 1 && (
          <nav aria-label={t("yearsNav")}>
            <ul className="flex flex-wrap gap-2">
              {years.map((item) => (
                <li key={item}>
                  <Link
                    href={item === years[0] ? "/retour-en-images" : `/retour-en-images/${item}`}
                    aria-current={item === year ? "page" : undefined}
                    className={cn(CHIP, "tabular-nums", item === year && CHIP_SELECTED)}
                  >
                    {item}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </PageHeader>
      <section aria-labelledby="gallery-year" className={cn(CONTAINER, "pb-16")}>
        <div className="mb-8">
          <h2 id="gallery-year" className={HEADING_2}>
            {t("yearTitle", { year })}
          </h2>
          <p className="text-ed-mute text-ev-meta mt-1">{t("count", { count: photos.length })}</p>
        </div>
        <GalleryGrid photos={photos} />
      </section>
    </div>
  )
}

export default GalleryPage
