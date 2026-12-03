import { getTranslations } from "next-intl/server"
import { ArrowRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { BUTTON_QUIET } from "@/lib/ui/classes"
import type { EditionMode } from "@/lib/festival/edition"
import type { LatestNewsItem } from "@/lib/queries/homepage"
import { Section } from "@/components/editorial/section"
import { NewsListItem } from "@/components/news/news-list-item"

type NewsSectionProps = {
  news: LatestNewsItem[]
  mode: EditionMode
}

const NewsSection = async ({ news, mode }: NewsSectionProps) => {
  if (news.length === 0) return null
  const t = await getTranslations()

  return (
    <Section
      id="actualites"
      title={t(`editorial.newsSection.title${mode === "bilan" ? "Past" : "Upcoming"}`)}
      action={
        <Link href="/actualites" className={BUTTON_QUIET}>
          {t("editorial.allNews")}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      }
    >
      <ul className="divide-primary/15 border-primary/15 divide-y border-y">
        {news.slice(0, 3).map((item) => (
          <li key={item.id}>
            <NewsListItem article={item} />
          </li>
        ))}
      </ul>
    </Section>
  )
}

export { NewsSection }
