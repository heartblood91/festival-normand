import { Prisma } from "@prisma/client"
import { cachedQuery } from "@/lib/cache"
import { prisma } from "@/lib/prisma"
import { activeThemeWhere } from "@/lib/themes/active"
import { editionYearRange } from "@/lib/festival/edition"
import { publicEventWhere } from "@/lib/queries/visibility"
import { isSkinKey, type SkinKey } from "@/lib/skins/registry"
import type { SkinTextsInput } from "@/lib/skins/texts"

export type ActiveSkin = {
  key: SkinKey
  themeSlug: string
  logo: string | null
  texts: SkinTextsInput
  /** The theme lists public events this edition: only then may the ribbon promise events. */
  hasEvents: boolean
}

const isMissingColumn = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  (error.code === "P2021" || error.code === "P2022")

/**
 * Skin of the first theme shown this year that names a known skin. Runs in the
 * public layout, so a database not yet migrated renders the regular site.
 */
export const getActiveSkin = async (year: number): Promise<ActiveSkin | null> =>
  cachedQuery(
    async () => {
      try {
        // Same filter as the theme page, so the ribbon never promises an empty list.
        const eventsWhere = {
          ...(await publicEventWhere()),
          dateStart: editionYearRange({ year }),
        }
        const themes = await prisma.theme.findMany({
          where: { skin: { not: null }, ...activeThemeWhere(year) },
          orderBy: [{ order: "asc" }, { nameFr: "asc" }],
          select: {
            slug: true,
            skin: true,
            skinLogo: true,
            ribbonTitleFr: true,
            ribbonTitleEn: true,
            ribbonDatesFr: true,
            ribbonDatesEn: true,
            ribbonCtaFr: true,
            ribbonCtaEn: true,
            _count: { select: { events: { where: eventsWhere } } },
          },
        })
        const theme = themes.find((candidate) => isSkinKey(candidate.skin))
        return theme && isSkinKey(theme.skin)
          ? {
              key: theme.skin,
              themeSlug: theme.slug,
              logo: theme.skinLogo,
              texts: {
                ribbonTitleFr: theme.ribbonTitleFr,
                ribbonTitleEn: theme.ribbonTitleEn,
                ribbonDatesFr: theme.ribbonDatesFr,
                ribbonDatesEn: theme.ribbonDatesEn,
                ribbonCtaFr: theme.ribbonCtaFr,
                ribbonCtaEn: theme.ribbonCtaEn,
              },
              hasEvents: theme._count.events > 0,
            }
          : null
      } catch (error) {
        if (isMissingColumn(error)) return null
        throw error
      }
    },
    ["active-skin", String(year)],
    { revalidate: 300, tags: ["events", "themes"] }
  )()
