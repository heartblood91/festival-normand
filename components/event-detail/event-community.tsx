import Image from "next/image"
import { getTranslations } from "next-intl/server"
import {
  Facebook,
  Instagram,
  Linkedin,
  Music2,
  Twitter,
  Youtube,
  type LucideIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { HEADING_3 } from "@/lib/ui/classes"
import { socialLabel, socialPlatform, type SocialPlatform } from "@/lib/events/social-links"
import type { EventDetail } from "@/lib/queries/events"

const ICONS: Record<SocialPlatform, LucideIcon> = {
  facebook: Facebook,
  instagram: Instagram,
  x: Twitter,
  youtube: Youtube,
  linkedin: Linkedin,
  tiktok: Music2,
}

const linkClass =
  "text-ed-bone hover:text-primary flex min-h-11 items-center gap-3 font-sans text-base break-words transition-colors"

export const communitySocials = (event: Pick<EventDetail, "socialLinks">) =>
  event.socialLinks.flatMap((url) => {
    const platform = socialPlatform(url)
    return platform ? [{ url, platform }] : []
  })

type EventCommunityProps = {
  event: Pick<EventDetail, "location" | "socialLinks" | "associations">
}

/** Social pages and partner associations of a site, as cells of the Organisateur grid. */
const EventCommunity = async ({ event }: EventCommunityProps) => {
  const socials = communitySocials(event)
  if (socials.length === 0 && event.associations.length === 0) return null
  const t = await getTranslations()

  return (
    <>
      {socials.length > 0 ? (
        <section aria-labelledby="community-social">
          <h3 id="community-social" className={cn(HEADING_3, "mb-3")}>
            {t("community.socialTitle")}
          </h3>
          <ul className="grid gap-1">
            {socials.map(({ url, platform }) => {
              const Icon = ICONS[platform]
              return (
                <li key={url}>
                  <a href={url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    <Icon className="text-primary size-5 shrink-0" aria-hidden="true" />
                    <span>
                      <span className="sr-only">
                        {t("community.socialLink", {
                          network: socialLabel(platform),
                          place: event.location,
                        })}
                      </span>
                      <span aria-hidden="true">{socialLabel(platform)}</span>
                      <span className="sr-only"> {t("a11y.newTab")}</span>
                    </span>
                  </a>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {event.associations.length > 0 ? (
        <section aria-labelledby="community-associations">
          <h3 id="community-associations" className={cn(HEADING_3, "mb-3")}>
            {t("community.associationsTitle")}
          </h3>
          <ul className="grid gap-3">
            {event.associations.map((association) => {
              const content = (
                <>
                  {association.logo ? (
                    <Image
                      src={association.logo}
                      alt=""
                      width={48}
                      height={48}
                      className="size-12 shrink-0 rounded-sm bg-white object-contain p-1"
                    />
                  ) : null}
                  <span className="min-w-0">{association.name}</span>
                </>
              )
              return (
                <li key={association.id}>
                  {association.url ? (
                    <a
                      href={association.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkClass}
                    >
                      {content}
                      <span className="sr-only"> {t("a11y.newTab")}</span>
                    </a>
                  ) : (
                    <p className="text-ed-bone flex min-h-11 items-center gap-3 font-sans text-base break-words">
                      {content}
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}
    </>
  )
}

export { EventCommunity }
