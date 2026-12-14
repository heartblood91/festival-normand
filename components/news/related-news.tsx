import Image from "next/image"
import { getTranslations } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { formatNewsDate } from "@/lib/utils/format-date"
import { BUTTON_SECONDARY, HEADING_3 } from "@/lib/ui/classes"
import { editionKicker, getEditionMode } from "@/lib/festival/edition"
import { getCurrentEdition } from "@/lib/queries/edition"
import { EventThumb } from "@/components/editorial/event-thumb"
import type { NewsListItem } from "@/lib/queries/news"
import type { Locale } from "@/lib/i18n/config"
import { fallbackLang } from "@/lib/i18n/db"

type RelatedNewsProps = {
  items: NewsListItem[]
  locale: Locale
  className?: string
}

/**
 * Side column of an article: the edition's programme, then the latest other articles.
 * The programme is always there, so the column never stands empty.
 */
const RelatedNews = async ({ items, locale, className }: RelatedNewsProps) => {
  const t = await getTranslations("news")
  const edition = await getCurrentEdition()

  return (
    <aside aria-label={t("asideLabel")} className={className}>
      <section aria-labelledby="news-programme-title">
        <p className="text-primary text-ev-label font-sans font-semibold tracking-[0.12em] uppercase">
          {editionKicker(edition, getEditionMode(edition), locale)}
        </p>
        <h2 id="news-programme-title" className={cn(HEADING_3, "mt-2")}>
          {t("asideProgramme", { year: edition.year })}
        </h2>
        <Link href="/evenements" className={cn(BUTTON_SECONDARY, "mt-4")}>
          {t("asideProgrammeLink")}
        </Link>
      </section>
      {items.length > 0 ? <RelatedList items={items} locale={locale} /> : null}
    </aside>
  )
}

const RelatedList = async ({ items, locale }: Omit<RelatedNewsProps, "className">) => {
  const t = await getTranslations("news")

  return (
    <section aria-labelledby="related-news-title" className="border-primary/20 mt-10 border-t pt-8">
      <h2
        id="related-news-title"
        className="text-ed-mute text-ev-label font-sans font-semibold tracking-[0.12em] uppercase"
      >
        {t("related")}
      </h2>
      <ul className="divide-primary/15 mt-2 divide-y">
        {items.map((item) => (
          <li key={item.slug}>
            <Link
              href={`/actualite/${item.slug}`}
              className="group grid grid-cols-[6rem_1fr] items-start gap-4 py-4"
            >
              <span className="bg-ed-bg-deep relative block aspect-[4/3] overflow-hidden">
                {item.coverImage ? (
                  // Decorative: the link is named by the article title.
                  <Image src={item.coverImage} alt="" fill sizes="6rem" className="object-cover" />
                ) : (
                  <EventThumb
                    category="ILLUMINATIONS"
                    title={item.title}
                    seed={item.slug}
                    className="h-full w-full border-0"
                  />
                )}
              </span>
              <span className="min-w-0">
                {item.publishedAt ? (
                  <time dateTime={item.publishedAt} className="text-ed-mute text-ev-label block">
                    {formatNewsDate(item.publishedAt, locale)}
                  </time>
                ) : null}
                <span
                  lang={fallbackLang(item, "title")}
                  className="text-foreground group-hover:text-primary text-ev-meta mt-1 block font-medium text-pretty transition-colors"
                >
                  {item.title}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export { RelatedNews }
