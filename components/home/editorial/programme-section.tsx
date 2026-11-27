import { getTranslations, getLocale } from "next-intl/server"
import { ArrowRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import type { Locale } from "@/lib/i18n/config"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET } from "@/lib/ui/classes"
import { formatNight, type FestivalNight } from "@/lib/festival/edition"
import type { EventListItem } from "@/lib/queries/events"
import type { HomeTheme } from "@/lib/queries/themes"
import { Section } from "@/components/editorial/section"
import { EventListCard } from "@/components/events/event-list-card"

type ProgrammeSectionProps = {
  nights: FestivalNight[]
  byNight: Record<string, number>
  events: EventListItem[]
  total: number
  /** Code of the night under way during the festival. */
  tonightCode?: string
  themes: HomeTheme[]
  year: number
  showPass: boolean
}

const NIGHT_CLASS = "flex min-h-11 flex-col gap-1 py-4"

const NIGHT_COLUMNS: Record<number, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
  5: "sm:grid-cols-3 lg:grid-cols-5",
}

// "What is on, and when": the nights in one row, then a few events of the edition.
const ProgrammeSection = async ({
  nights,
  byNight,
  events,
  total,
  tonightCode,
  themes,
  year,
  showPass,
}: ProgrammeSectionProps) => {
  const t = await getTranslations()
  const locale = (await getLocale()) as Locale

  return (
    <Section
      id="programme"
      title={t("editorial.threeNights.title", { count: nights.length })}
      action={
        total > 0 ? (
          <Link href="/evenements" className={BUTTON_QUIET}>
            {t("editorial.viewAll", { count: total })}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null
      }
    >
      <ul
        className={cn(
          "border-primary/15 divide-primary/15 grid divide-y border-y sm:divide-x sm:divide-y-0",
          NIGHT_COLUMNS[nights.length]
        )}
      >
        {nights.map((night) => {
          const count = byNight[night.code] ?? 0
          const content = (
            <>
              <span className="text-ev-data font-semibold">
                {formatNight(night, locale, "full")}
                <span className="sr-only"> {year}</span>
              </span>
              <span className="text-ev-meta text-ed-mute">
                {t(`editorial.threeNights.roles.${night.role}.sub`)} ·{" "}
                {t("editorial.threeNights.count", { count })}
              </span>
            </>
          )
          return (
            <li
              key={night.date}
              data-night={night.code}
              aria-current={night.code === tonightCode ? "date" : undefined}
              className="sm:px-6 sm:first:pl-0"
            >
              {count > 0 ? (
                <Link
                  href={`/evenements?date=${night.code}`}
                  className={cn(NIGHT_CLASS, "hover:text-primary transition-colors")}
                >
                  {content}
                </Link>
              ) : (
                <div className={NIGHT_CLASS}>{content}</div>
              )}
            </li>
          )
        })}
      </ul>

      {themes.map((theme) => (
        <p key={theme.slug} className="text-ed-bone text-ev-body mt-6 flex items-center gap-3">
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: theme.color }}
            aria-hidden="true"
          />
          <span>
            {t.rich("editorial.theme.line", {
              year,
              name: theme.name,
              link: (chunks) => (
                <Link
                  href={`/thematique/${encodeURIComponent(theme.slug)}`}
                  className="text-primary font-semibold underline-offset-4 hover:underline"
                >
                  {chunks}
                </Link>
              ),
            })}
          </span>
        </p>
      ))}

      {events.length > 0 ? (
        <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event, index) => (
            <EventListCard key={event.id} event={event} priority={index < 3} showPass={showPass} />
          ))}
        </div>
      ) : null}
    </Section>
  )
}

export { ProgrammeSection }
