import { getLocale, getTranslations } from "next-intl/server"
import { ArrowUpRight } from "lucide-react"
import type { Locale } from "@/lib/i18n/config"
import { Link } from "@/lib/i18n/routing"
import { getRegistrationLinks } from "@/lib/queries/registration-links"
import { getCurrentEdition } from "@/lib/queries/edition"
import { departmentByEnum, departmentName } from "@/lib/festival/departments"
import { departmentRegistrations } from "@/lib/festival/registration"
import { HEADING_2 } from "@/lib/ui/classes"
import { Notice } from "@/components/editorial/notice"

const ROW_CLASS = "flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"

// Registration is editorial: each Norman department points to its own form
// (Tourinsoft questionnaire-web, or the department's own site for Calvados).
// URLs are managed in the admin; all five departments are always listed.
export const DepartmentRegistrationLinks = async () => {
  const t = await getTranslations("registration")
  const locale = (await getLocale()) as Locale
  const [links, edition] = await Promise.all([getRegistrationLinks(), getCurrentEdition()])
  const departments = departmentRegistrations(links)
  const allClosed = departments.every(({ url }) => !url)

  return (
    <section className="mb-14" aria-labelledby="registration-links-heading">
      <h2 id="registration-links-heading" className={HEADING_2}>
        {t("byDepartmentTitle")}
      </h2>
      <p className="text-ed-bone text-ev-meta mt-2">{t("byDepartmentIntro")}</p>

      {allClosed ? (
        <Notice role="status" className="mt-6">
          <p>
            {t.rich("closedNotice", {
              year: edition.year,
              link: (chunks) => (
                <Link href="/contact" className="text-primary underline underline-offset-4">
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </Notice>
      ) : null}

      <ul className="divide-primary/15 border-primary/15 mt-6 divide-y border-y">
        {departments.map(({ department, code, url }) => {
          const meta = departmentByEnum(department)
          const name = (
            <span className="flex items-baseline gap-4">
              <span
                className="text-primary text-ev-data w-6 font-semibold tabular-nums"
                aria-hidden="true"
              >
                {code}
              </span>
              <span className="text-ev-data font-medium">
                {meta ? departmentName(meta, locale) : department}
                <span className="sr-only"> — {t("departmentNumber", { code })}</span>
              </span>
            </span>
          )

          return (
            <li key={department}>
              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group text-foreground hover:text-primary transition-colors ${ROW_CLASS}`}
                >
                  {name}
                  <span className="text-primary text-ev-meta inline-flex items-center gap-1 font-medium">
                    {t("cta")}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                    <span className="sr-only">{t("newTab")}</span>
                  </span>
                </a>
              ) : (
                <div className={`text-foreground ${ROW_CLASS}`}>
                  {name}
                  <span className="text-ed-mute text-ev-meta">{t("comingSoon")}</span>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
