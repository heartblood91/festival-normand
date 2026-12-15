import Image from "next/image"
import { getLocale } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { HEADING_3 } from "@/lib/ui/classes"
import { formatNewsDate } from "@/lib/utils/format-date"
import { EventThumb } from "@/components/editorial/event-thumb"
import { fallbackLang } from "@/lib/i18n/db"

type NewsListItemProps = {
  article: {
    title: string
    slug: string
    excerpt?: string | null
    coverImage?: string | null
    publishedAt?: string | null
    frFallbacks?: readonly string[]
  }
  headingLevel?: "h2" | "h3"
  priority?: boolean
}

// One article as a row without a box: image, then date, title and excerpt.
// Meant to sit in a `ul` with `divide-y` rules.
const NewsListItem = async ({
  article,
  headingLevel = "h3",
  priority = false,
}: NewsListItemProps) => {
  const locale = await getLocale()
  const Heading = headingLevel

  return (
    <Link
      href={`/actualite/${article.slug}`}
      className="group grid gap-4 py-6 md:grid-cols-[16rem_1fr] md:gap-8"
    >
      <div className="bg-ed-bg-deep relative aspect-[16/10] w-full overflow-hidden">
        {article.coverImage ? (
          // Decorative: the link is named by the article title.
          <Image
            src={article.coverImage}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 16rem"
            className="object-cover"
            priority={priority}
          />
        ) : (
          <div data-testid="news-thumb-fallback" className="absolute inset-0">
            <EventThumb
              category="ILLUMINATIONS"
              title={article.title}
              seed={article.slug}
              className="h-full w-full border-0"
            />
          </div>
        )}
      </div>
      <div>
        {article.publishedAt ? (
          <time dateTime={article.publishedAt} className="text-ed-mute text-ev-meta block">
            {formatNewsDate(article.publishedAt, locale)}
          </time>
        ) : null}
        <Heading
          lang={fallbackLang(article, "title")}
          className={cn(HEADING_3, "group-hover:text-primary mt-1 transition-colors")}
        >
          {article.title}
        </Heading>
        {article.excerpt ? (
          <p
            lang={fallbackLang(article, "excerpt")}
            className="text-ed-bone text-ev-body mt-2 line-clamp-3"
          >
            {article.excerpt}
          </p>
        ) : null}
      </div>
    </Link>
  )
}

export { NewsListItem }
