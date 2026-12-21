import type { Locale } from "@/lib/i18n/config"
import { notFound } from "next/navigation"
import Image from "next/image"
import { prisma } from "@/lib/prisma"
import { fallbackLang, localizeEntity } from "@/lib/i18n/db"
import { PreviewBar } from "@/components/admin/preview-bar"
import { PageHeader } from "@/components/editorial/page-header"
import { MarkdownContent } from "@/components/news/markdown-content"
import { requireAdminPage } from "@/lib/rbac"
import { CONTAINER } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"
import { formatNewsDate } from "@/lib/utils/format-date"

type NewsPreviewPageProps = {
  params: Promise<{ locale: string; id: string }>
}

const NewsPreviewPage = async ({ params }: NewsPreviewPageProps) => {
  await requireAdminPage()
  const { locale, id } = (await params) as { locale: Locale; id: string }

  const rawArticle = await prisma.news.findUnique({
    where: { id },
  })

  if (!rawArticle) {
    notFound()
  }

  const article = {
    ...localizeEntity(rawArticle, locale, ["title", "excerpt", "content", "coverImageAlt"]),
    publishedAt: rawArticle.publishedAt?.toISOString() ?? null,
  }

  // Same shell as the public article, inside the editorial palette the public layout applies.
  return (
    <div className="editorial bg-background text-foreground min-h-dvh pt-16 font-sans">
      <PreviewBar backUrl={`/admin/news/${id}/edit`} />
      <main>
        <article>
          <PageHeader
            title={article.title}
            titleLang={fallbackLang(article, "title")}
            meta={
              article.publishedAt ? (
                <time dateTime={article.publishedAt}>
                  {formatNewsDate(article.publishedAt, locale)}
                </time>
              ) : null
            }
          />

          <div className={cn(CONTAINER, "pb-16 lg:grid lg:grid-cols-12 lg:gap-x-12")}>
            <div className="min-w-0 lg:col-span-8">
              {article.coverImage ? (
                <div className="relative mb-10 aspect-[16/9] w-full overflow-hidden">
                  <Image
                    src={article.coverImage}
                    alt={article.coverImageAlt || ""}
                    lang={fallbackLang(article, "coverImageAlt")}
                    fill
                    sizes="(max-width: 1024px) 100vw, 66vw"
                    className="object-cover"
                    priority
                    unoptimized
                  />
                </div>
              ) : null}

              <div className="max-w-[70ch]">
                <MarkdownContent
                  content={article.content}
                  lang={fallbackLang(article, "content")}
                />
              </div>
            </div>
          </div>
        </article>
      </main>
    </div>
  )
}

export default NewsPreviewPage
