import { getTranslations } from "next-intl/server"
import { EventSection } from "@/components/event-detail/event-section"
import { HistoryLink } from "@/components/event-detail/history-link"
import { FundraisingCallout } from "@/components/events/fundraising-callout"
import { PassPatrimoineCallout } from "@/components/events/pass-patrimoine-callout"
import { isFundraisingUrl } from "@/lib/fundraising/fondation"

type GoFurtherProps = {
  historyUrl: string | null
  fundraising: { url: string | null; title: string | null; image: string | null }
  /** Canonical Pass Patrimoine page, already filtered by the site setting. */
  passPage: string | null
}

const ROW = "py-6 first:pt-0 last:pb-0 lg:px-8 lg:py-0 lg:first:pl-0 lg:last:pr-0"

/** History, fundraising and Pass Patrimoine, as equal columns between hairlines. */
export const GoFurther = async ({ historyUrl, fundraising, passPage }: GoFurtherProps) => {
  const hasFundraising = Boolean(fundraising.url && isFundraisingUrl(fundraising.url))
  if (!historyUrl && !hasFundraising && !passPage) return null
  const t = await getTranslations("events")

  return (
    <EventSection id="go-further-title" title={t("goFurther")} landmark={false}>
      <div className="divide-primary/15 grid divide-y lg:auto-cols-fr lg:grid-flow-col lg:divide-x lg:divide-y-0">
        {historyUrl ? (
          <div className={ROW}>
            <HistoryLink url={historyUrl} />
          </div>
        ) : null}
        {hasFundraising ? (
          <div className={ROW}>
            <FundraisingCallout {...fundraising} />
          </div>
        ) : null}
        {passPage ? (
          <div className={ROW}>
            <PassPatrimoineCallout url={passPage} enabled />
          </div>
        ) : null}
      </div>
    </EventSection>
  )
}
