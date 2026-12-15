import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { ParcoursHeader } from "@/components/travel-book/parcours-header"
import { MyTravelBook } from "@/components/travel-book/my-travel-book"
import { SharedTravelBook } from "@/components/travel-book/shared-travel-book"
import { getTravelBookEvents } from "@/lib/queries/travel-book"
import { SHARE_PARAM, parseShareParam } from "@/lib/travel-book/share-url"
import type { Locale } from "@/lib/i18n/config"
import { localeAlternates } from "@/lib/seo/alternates"
import { routingBaseUrl } from "@/lib/routing/osrm"

type ParcoursPageProps = {
  params: Promise<{ locale: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export const generateMetadata = async ({
  params,
  searchParams,
}: ParcoursPageProps): Promise<Metadata> => {
  const { locale } = (await params) as { locale: Locale }
  const share = parseShareParam((await searchParams)[SHARE_PARAM])
  const t = await getTranslations({ locale, namespace: "travelBook" })
  return {
    title: share.status === "absent" ? t("title") : t("sharedTitle"),
    description: t("metaDescription"),
    // Content depends on this browser's storage or on a private link: nothing to index.
    robots: { index: false, follow: true },
    alternates: localeAlternates(locale, "/parcours"),
  }
}

// Reads searchParams, so it renders on demand: no ISR exports here.
const ParcoursPage = async ({ params, searchParams }: ParcoursPageProps) => {
  const { locale } = (await params) as { locale: Locale }
  setRequestLocale(locale)
  const t = await getTranslations("travelBook")
  const share = parseShareParam((await searchParams)[SHARE_PARAM])

  if (share.status === "absent") {
    return (
      <div className="font-sans">
        <ParcoursHeader title={t("title")} lede={t("lede")} />
        <MyTravelBook roadTimes={routingBaseUrl() !== null} />
      </div>
    )
  }

  // Ids are checked against publicEventWhere: unknown or unpublished ones drop out.
  const events = share.status === "ok" ? await getTravelBookEvents(share.ids, locale) : []
  return (
    <div className="font-sans">
      <ParcoursHeader
        title={t("sharedTitle")}
        lede={share.status === "ok" ? t("sharedLede") : undefined}
      />
      <SharedTravelBook
        events={events}
        missing={share.status === "ok" ? share.ids.length - events.length : 0}
        invalid={share.status === "invalid"}
      />
    </div>
  )
}

export default ParcoursPage
