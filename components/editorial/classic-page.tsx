import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { CONTAINER } from "@/lib/ui/classes"
import { MarkdownContent } from "@/components/news/markdown-content"
import { Breadcrumb } from "@/components/editorial/breadcrumb"
import { PageHeader } from "@/components/editorial/page-header"
import { stripLeadingTitle } from "@/lib/utils/markdown"
import { fallbackLang } from "@/lib/i18n/db"

type ClassicPageProps = {
  title: string
  content: string
  /** Fields shown in French on an English page (`frFallbacks` of the localized page). */
  frFallbacks?: readonly string[]
  /** Rendered before the markdown body (e.g. the actions a visitor came for) */
  lead?: ReactNode
  /** Rendered after the markdown body */
  children?: ReactNode
}

// Shared editorial shell for long-form markdown pages
// (festival, inscription, legal notice, accessibility statement).
const ClassicPage = ({ title, content, frFallbacks, lead, children }: ClassicPageProps) => {
  const titleLang = fallbackLang({ frFallbacks }, "title")
  return (
    <article>
      <Breadcrumb items={[{ label: title, lang: titleLang }]} />
      <PageHeader title={title} titleLang={titleLang} />
      <div className={cn(CONTAINER, "pb-16")}>
        <div className="max-w-[65ch]">
          {lead}
          <MarkdownContent
            content={stripLeadingTitle(content, title)}
            lang={fallbackLang({ frFallbacks }, "content")}
          />
          {children}
        </div>
      </div>
    </article>
  )
}

export { ClassicPage }
