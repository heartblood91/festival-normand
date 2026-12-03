import Image from "next/image"
import { getTranslations } from "next-intl/server"
import type { PartnerItem } from "@/lib/queries/homepage"
import { Section } from "@/components/editorial/section"

type PartnersProps = {
  partners: PartnerItem[]
}

const Partners = async ({ partners }: PartnersProps) => {
  if (partners.length === 0) return null
  const t = await getTranslations()

  return (
    <Section id="partenaires" title={t("editorial.partnersSection.title")}>
      {/* Flex instead of a grid: an incomplete last row is centred, never padded with empty cells. */}
      <ul
        data-testid="partner-list"
        className="flex flex-wrap items-center justify-center gap-x-12 gap-y-10"
      >
        {partners.map((partner) => {
          const mark = partner.logo ? (
            <span className="relative block h-16 w-36">
              {/* Logos are uploaded on white: invert them and screen-blend so the white
                  becomes black and disappears, leaving a monochrome mark on the dark page. */}
              <Image
                src={partner.logo}
                alt={partner.name}
                fill
                sizes="144px"
                data-partner-logo
                className="object-contain opacity-80 mix-blend-screen [filter:grayscale(1)_invert(1)_contrast(1.25)] transition-opacity group-hover:opacity-100"
              />
            </span>
          ) : (
            <span className="text-ed-bone text-ev-body block max-w-36 text-center font-medium">
              {partner.name}
            </span>
          )
          return (
            <li key={partner.id}>
              {partner.website ? (
                <a
                  href={partner.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-11 items-center"
                  aria-label={`${partner.name} ${t("a11y.newTab")}`}
                >
                  {mark}
                </a>
              ) : (
                mark
              )}
            </li>
          )
        })}
      </ul>

      <p className="text-ev-meta text-ed-bone mx-auto mt-10 max-w-3xl text-center">
        {t("editorial.partnersSection.note")}
      </p>
    </Section>
  )
}

export { Partners }
