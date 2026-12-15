import type { ReactNode } from "react"
import { getTranslations } from "next-intl/server"
import { Accessibility, CalendarDays, MapPin, Ticket, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { ESSENTIALS_GRID } from "@/lib/ui/classes"
import { formatFullDateRange, formatTime } from "@/lib/utils/format-date"
import { pricingDisplay, pricingLabelsFrom } from "@/lib/events/pricing"
import type { EventDetail } from "@/lib/queries/events"
import { fallbackLang } from "@/lib/i18n/db"
import { formatCity } from "@/lib/text/title-case"

type EventEssentialsProps = {
  event: Pick<
    EventDetail,
    | "dateStart"
    | "dateEnd"
    | "timeStart"
    | "timeEnd"
    | "location"
    | "city"
    | "department"
    | "pricing"
    | "pricingType"
    | "childrenPricingType"
    | "childrenPriceMin"
    | "childrenPriceMax"
    | "accessible"
  > & { frFallbacks?: readonly string[] }
  locale: string
  className?: string
}

type CellProps = {
  icon: LucideIcon
  label: string
  value: ReactNode
  detail?: ReactNode
  className?: string
}

const Cell = ({ icon: Icon, label, value, detail, className }: CellProps) => (
  <div className={cn("border-primary/20", className)}>
    <dt className="text-ed-mute text-ev-label flex items-center gap-2 font-medium">
      <Icon className="text-primary size-4 shrink-0" aria-hidden="true" />
      {label}
    </dt>
    <dd className="text-foreground text-ev-data mt-1.5 font-medium break-words">
      <span className="block first-letter:uppercase">{value}</span>
      {detail ? (
        <span className="text-ed-bone text-ev-meta block font-normal">{detail}</span>
      ) : null}
    </dd>
  </div>
)

/** Quand, Où, Tarif, Accessibilité: the four answers a visitor looks for first. */
export const EventEssentials = async ({ event, locale, className }: EventEssentialsProps) => {
  const t = await getTranslations("events")
  const tDepartments = await getTranslations("departments")

  const start = formatTime(event.timeStart ?? undefined)
  const end = formatTime(event.timeEnd ?? undefined)
  const time = start ? (end ? `${start} – ${end}` : t("fromTime", { time: start })) : null
  const price = pricingDisplay(event, pricingLabelsFrom(t), locale)
  // The free-text detail is the organiser's own wording, in French until translated.
  const priceText = (text: string | null) =>
    text ? <span lang={fallbackLang(event, "pricing")}>{text}</span> : null

  return (
    <section
      aria-labelledby="essentials-title"
      data-testid="event-essentials"
      className={cn("mx-auto max-w-7xl px-4 md:px-6", className)}
    >
      <h2 id="essentials-title" className="sr-only">
        {t("practicalInfo")}
      </h2>
      <dl className={cn("border-primary/20 grid grid-cols-2 border-y", ESSENTIALS_GRID)}>
        <Cell
          icon={CalendarDays}
          label={t("when")}
          value={formatFullDateRange(event.dateStart, event.dateEnd, locale)}
          detail={time}
          className="col-span-2 py-4 lg:col-span-1 lg:pr-6"
        />
        <Cell
          icon={MapPin}
          label={t("where")}
          value={event.location}
          detail={`${formatCity(event.city)} · ${tDepartments(event.department)}`}
          className="col-span-2 border-t py-4 lg:col-span-1 lg:border-t-0 lg:border-l lg:px-6"
        />
        <Cell
          icon={Ticket}
          label={t("price")}
          value={
            price.tags.length > 0 ? (
              <span className="flex flex-wrap gap-1.5 pt-0.5">
                {price.tags.map((tag) => (
                  <span
                    key={tag}
                    data-testid="pricing-tag"
                    className="border-primary/40 text-foreground text-ev-label inline-flex min-h-7 items-center border px-2 font-medium"
                  >
                    {tag}
                  </span>
                ))}
              </span>
            ) : (
              priceText(price.detail)
            )
          }
          detail={price.tags.length > 0 ? priceText(price.detail) : null}
          className="xs:max-lg:pr-4 xs:col-span-1 col-span-2 border-t py-4 lg:border-t-0 lg:border-l lg:px-6"
        />
        <Cell
          icon={Accessibility}
          label={t("access")}
          value={event.accessible ? t("accessible") : t("accessUnknown")}
          className="xs:max-lg:pl-4 xs:col-span-1 xs:border-l col-span-2 border-t py-4 lg:border-t-0 lg:px-6"
        />
      </dl>
    </section>
  )
}
