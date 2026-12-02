import { getTranslations, getLocale } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import type { Locale } from "@/lib/i18n/config"
import { DEPARTMENTS, departmentName } from "@/lib/festival/departments"
import { Section } from "@/components/editorial/section"
import { NormandyMap } from "@/components/editorial/normandy-map"
import { HomeMap } from "@/components/home/editorial/home-map"
import { hasMapboxToken } from "@/lib/map/token"

type NormandySectionProps = {
  byDepartment: Record<string, number>
}

const NormandySection = async ({ byDepartment }: NormandySectionProps) => {
  const t = await getTranslations()
  const locale = (await getLocale()) as Locale

  const departments = DEPARTMENTS.map((d) => ({
    code: d.code,
    // The programme filter writes its values in lower case.
    param: d.enum.toLowerCase(),
    name: departmentName(d, locale),
    count: byDepartment[d.enum] ?? 0,
  }))
  const withEvents = departments.filter((d) => d.count > 0)
  const soon = departments.filter((d) => d.count === 0).map((d) => d.name)

  return (
    <Section
      id="normandie"
      title={t("editorial.mapSection.title")}
      lede={t("editorial.mapSection.text")}
    >
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_22rem]">
        {/* The drawn outline stays as a fallback when no Mapbox token is configured. */}
        {hasMapboxToken() ? (
          <HomeMap />
        ) : (
          <NormandyMap
            departments={departments}
            label={t("editorial.mapSection.mapLabel")}
            className="h-auto w-full"
          />
        )}
        <div>
          {withEvents.length > 0 ? (
            <ul className="divide-primary/15 border-primary/15 divide-y border-y">
              {withEvents.map((d) => (
                <li key={d.code}>
                  <Link
                    href={`/evenements?dept=${d.param}`}
                    className="hover:text-primary flex min-h-11 items-baseline justify-between gap-4 py-3 transition-colors"
                  >
                    <span className="text-ev-data font-medium">{d.name}</span>
                    <span className="text-ev-meta text-ed-mute">
                      {t("editorial.mapSection.placesCount", { count: d.count })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {soon.length > 0 ? (
            <p className="text-ev-meta text-ed-mute mt-4">
              {t("editorial.mapSection.soonList", {
                list: new Intl.ListFormat(locale, { type: "conjunction" }).format(soon),
              })}
            </p>
          ) : null}
        </div>
      </div>
    </Section>
  )
}

export { NormandySection }
