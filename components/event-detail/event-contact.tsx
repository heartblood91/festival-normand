import { getTranslations } from "next-intl/server"
import { Mail, Phone, Globe } from "lucide-react"
import type { EventDetail } from "@/lib/queries/events"

type EventContactProps = {
  event: Pick<EventDetail, "organizer" | "email" | "phone" | "website">
}

const linkClass =
  "text-primary inline-flex min-h-11 items-center gap-2.5 underline-offset-4 hover:underline"

/** Organizer name and contact links; the section title is "Organisateur". */
const EventContact = async ({ event }: EventContactProps) => {
  if (!event.organizer && !event.email && !event.phone && !event.website) return null
  const t = await getTranslations()

  return (
    <div>
      {event.organizer ? (
        <p className="text-foreground text-ev-data font-medium">{event.organizer}</p>
      ) : null}
      {event.email || event.phone || event.website ? (
        <ul className="mt-2 grid gap-1">
          {event.email ? (
            <li>
              <a href={`mailto:${event.email}`} className={`${linkClass} break-all`}>
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                {event.email}
              </a>
            </li>
          ) : null}
          {event.phone ? (
            <li>
              <a href={`tel:${event.phone}`} className={linkClass}>
                <Phone className="size-4 shrink-0" aria-hidden="true" />
                {event.phone}
              </a>
            </li>
          ) : null}
          {event.website ? (
            <li>
              <a
                href={event.website}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkClass} break-all`}
              >
                <Globe className="size-4 shrink-0" aria-hidden="true" />
                {event.website.replace(/^https?:\/\//, "")}
                <span className="sr-only"> {t("a11y.newTab")}</span>
              </a>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  )
}

export { EventContact }
