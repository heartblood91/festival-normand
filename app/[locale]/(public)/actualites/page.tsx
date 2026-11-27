import type { Metadata } from "next"
import type { Locale } from "@/lib/i18n/config"
import Image from "next/image"
import { ArrowRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { getTranslations } from "next-intl/server"
import { getNews } from "@/lib/queries/news"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, CONTAINER, HEADING_2 } from "@/lib/ui/classes"
import { isFreshNews } from "@/lib/news/freshness"
import { NewsListItem } from "@/components/news/news-list-item"
import { EventThumb } from "@/components/editorial/event-thumb"
import { PageHeader } from "@/components/editorial/page-header"
import { Notice } from "@/components/editorial/notice"
import { formatNewsDate } from "@/lib/utils/format-date"

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pierresenlumieres.fr"

export const revalidate = 600

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> => {
  const { locale } = (await params) as { locale: Locale }
  const t = await getTranslations({ locale })

  return {
    title: t("news.title"),
    description: t("news.subtitle"),
    openGraph: {
      title: `${t("news.title")} — Pierres en Lumières`,
      description: t("news.subtitle"),
    },
    alternates: {
      languages: {
        fr: `${BASE_URL}/fr/actualites`,
        en: `${BASE_URL}/en/actualites`,
      },
    },
  }
}

type NewsListPageProps = {
  params: Promise<{ locale: string }>
}

const NewsListPage = async ({ params }: NewsListPageProps) => {
  const { locale } = (await params) as { locale: Locale }
  const t = await getTranslations()
  const articles = await getNews(locale)
  const [featured, ...rest] = articles

  return (
    <div>
      <PageHeader title={t("news.title")} lede={t("news.subtitle")} />

      <div className={cn(CONTAINER, "pb-16")}>
        {articles.length === 0 ? (
          <Notice role="status">
            <p className="text-foreground font-medium">{t("news.noResults")}</p>
            <p>{t("news.noResultsHint")}</p>
          </Notice>
        ) : (
          <>
            {featured ? (
              <Link
                href={`/actualite/${featured.slug}`}
                className="group mb-10 grid gap-6 md:grid-cols-[1.15fr_1fr] md:items-center md:gap-10"
              >
                <div className="bg-ed-bg-deep relative aspect-[16/10] w-full overflow-hidden">
                  {featured.coverImage ? (
                    // Decorative: the link is named by the article title.
                    <Image
                      src={featured.coverImage}
                      alt=""
                      fill
                      sizes="(max-width: 768px) 100vw, 55vw"
                      className="object-cover"
                      priority
                    />
                  ) : (
                    <div data-testid="news-thumb-fallback" className="absolute inset-0">
                      <EventThumb
                        category="ILLUMINATIONS"
                        title={featured.title}
                        seed={featured.slug}
                        className="h-full w-full border-0"
                      />
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-3">
                  {isFreshNews(featured.publishedAt, new Date()) ? (
                    <span className="text-primary text-ev-label font-medium">
                      {t("news.featured")}
                    </span>
                  ) : null}
                  {featured.publishedAt ? (
                    <time dateTime={featured.publishedAt} className="text-ed-bone text-ev-meta">
                      {formatNewsDate(featured.publishedAt, locale)}
                    </time>
                  ) : null}
                  <h2 className={cn(HEADING_2, "group-hover:text-primary transition-colors")}>
                    {featured.title}
                  </h2>
                  {featured.excerpt ? (
                    <p className="text-ed-bone text-ev-body">{featured.excerpt}</p>
                  ) : null}
                  <span className={BUTTON_QUIET}>
                    {t("editorial.readArticle")}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ) : null}

            {rest.length > 0 ? (
              <ul className="divide-primary/15 border-primary/15 divide-y border-y">
                {rest.map((article, index) => (
                  <li key={article.id}>
                    <NewsListItem article={article} headingLevel="h2" priority={index < 2} />
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

export default NewsListPage
