import type { Metadata } from "next"
import type { Locale } from "@/lib/i18n/config"
import { notFound } from "next/navigation"
import Image from "next/image"
import { ArrowLeft } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { getNewsBySlug } from "@/lib/queries/news"
import { MarkdownContent } from "@/components/news/markdown-content"
import { Breadcrumb } from "@/components/editorial/breadcrumb"
import { PageHeader } from "@/components/editorial/page-header"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, CONTAINER } from "@/lib/ui/classes"
import { formatNewsDate } from "@/lib/utils/format-date"
import { localeAlternates } from "@/lib/seo/alternates"
import { ogImages } from "@/lib/seo/og-image"
import { descriptionToPlainText } from "@/lib/events/description"
import { markdownToHtml, stripLeadingTitle } from "@/lib/utils/markdown"

export const revalidate = 1800
// Fail the build instead of serving 500s if a dynamic API (headers, cookies)
// sneaks into this ISR route: on-demand renders of new slugs would crash.
export const dynamic = "error"

// Every slug renders on its first request, then lives in the ISR cache: the
// build never queries the database (prerendering all slugs exhausted Neon).
export const dynamicParams = true

export const generateStaticParams = async (): Promise<{ locale: string; slug: string }[]> => []

type NewsDetailPageProps = {
  params: Promise<{ locale: string; slug: string }>
}

export const generateMetadata = async ({ params }: NewsDetailPageProps): Promise<Metadata> => {
  const { locale, slug } = (await params) as { locale: Locale; slug: string }
  const article = await getNewsBySlug(slug, locale)

  if (!article) {
    return { title: locale === "en" ? "Article not found" : "Article introuvable" }
  }

  // Without an excerpt, the opening of the text, without its Markdown marks.
  const description =
    article.excerpt ||
    descriptionToPlainText(markdownToHtml(stripLeadingTitle(article.content, article.title))).slice(
      0,
      160
    )

  return {
    title: article.title,
    description,
    openGraph: {
      title: article.title,
      description,
      images: ogImages(article.coverImage),
      type: "article",
      publishedTime: article.publishedAt ?? undefined,
    },
    alternates: localeAlternates(locale, `/actualite/${slug}`),
  }
}

const NewsDetailPage = async ({ params }: NewsDetailPageProps) => {
  const { locale, slug } = (await params) as { locale: Locale; slug: string }
  setRequestLocale(locale)
  const t = await getTranslations()
  const article = await getNewsBySlug(slug, locale)

  if (!article) {
    notFound()
  }

  return (
    <article>
      <Breadcrumb
        items={[{ href: "/actualites", label: t("news.breadcrumbNews") }, { label: article.title }]}
      />

      <PageHeader
        title={article.title}
        meta={
          article.publishedAt ? (
            <time dateTime={article.publishedAt}>
              {formatNewsDate(article.publishedAt, locale)}
            </time>
          ) : null
        }
      />

      <div className={cn(CONTAINER, "pb-16")}>
        <div className="max-w-[65ch]">
          {article.coverImage ? (
            <div className="relative mb-10 aspect-[16/9] w-full overflow-hidden">
              <Image
                src={article.coverImage}
                alt={article.coverImageAlt || ""}
                fill
                sizes="(max-width: 768px) 100vw, 65ch"
                className="object-cover"
                priority
              />
            </div>
          ) : null}

          <MarkdownContent content={article.content} />

          <Link href="/actualites" className={cn(BUTTON_QUIET, "mt-12")}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("news.backToNews")}
          </Link>
        </div>
      </div>
    </article>
  )
}

export default NewsDetailPage
