import { getTranslations } from "next-intl/server"
import { BookOpen, ExternalLink } from "lucide-react"
import { HEADING_3 } from "@/lib/ui/classes"

type HistoryLinkProps = {
  url: string | null
}

/** "Prolonger la visite" row pointing to the history of the site. */
const HistoryLink = async ({ url }: HistoryLinkProps) => {
  if (!url) return null
  const t = await getTranslations()
  const host = new URL(url).hostname.replace(/^www\./, "")

  return (
    <div className="flex flex-col gap-3">
      {/* Hidden from screen readers: the host is already part of the link's name. */}
      <p
        aria-hidden="true"
        className="text-ed-mute text-ev-label flex items-center gap-2 font-medium"
      >
        <BookOpen className="text-primary size-4 shrink-0" />
        <span className="break-all">{host}</span>
      </p>
      <h3 className={HEADING_3}>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-primary group -my-2 inline-flex min-h-11 items-center gap-2"
        >
          <span className="underline-offset-4 group-hover:underline">{t("events.history")}</span>
          <span className="sr-only">
            {" "}
            {host} {t("a11y.newTab")}
          </span>
          <ExternalLink className="text-ed-mute size-4 shrink-0" aria-hidden="true" />
        </a>
      </h3>
      <p className="text-ed-bone text-ev-meta">{t("events.historyHint")}</p>
    </div>
  )
}

export { HistoryLink }
