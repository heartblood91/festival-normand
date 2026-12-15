import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { CONTAINER } from "@/lib/ui/classes"
import { MarkdownContent } from "@/components/news/markdown-content"
import { Breadcrumb } from "@/components/editorial/breadcrumb"
import { PageHeader } from "@/components/editorial/page-header"
import {
  PageActions,
  PageToc,
  TOC_MIN_ENTRIES,
  type TocEntry,
} from "@/components/editorial/page-aside"
import { stripLeadingTitle } from "@/lib/utils/markdown"
import { headingIdsByLine, markdownHeadings } from "@/lib/utils/markdown-headings"
import { fallbackLang } from "@/lib/i18n/db"

type ClassicPageProps = {
  title: string
  content: string
  /** Fields shown in French on an English page (`frFallbacks` of the localized page). */
  frFallbacks?: readonly string[]
  /** Rendered before the markdown body (e.g. the actions a visitor came for) */
  lead?: ReactNode
  /** Headings rendered by `lead`, listed first in "On this page". */
  leadHeadings?: readonly TocEntry[]
  /** The registration page does not link to itself. */
  hideRegister?: boolean
  /** Rendered after the markdown body */
  children?: ReactNode
}

// Shared editorial shell for long-form markdown pages
// (festival, inscription, legal notice, accessibility statement).
// On a wide screen the text takes two thirds and a side column the rest: "On this page"
// and what to do next. The text itself keeps a readable line length (about 80 characters).
const ClassicPage = ({
  title,
  content,
  frFallbacks,
  lead,
  leadHeadings = [],
  hideRegister = false,
  children,
}: ClassicPageProps) => {
  const titleLang = fallbackLang({ frFallbacks }, "title")
  const contentLang = fallbackLang({ frFallbacks }, "content")
  const body = stripLeadingTitle(content, title)
  const headings = markdownHeadings(body)
  const toc = [...leadHeadings, ...headings.map((heading) => ({ ...heading, lang: contentLang }))]
  const hasToc = toc.length >= TOC_MIN_ENTRIES

  return (
    <article>
      <Breadcrumb items={[{ label: title, lang: titleLang }]} />
      <PageHeader title={title} titleLang={titleLang} />
      <div className={cn(CONTAINER, "pb-16 lg:grid lg:grid-cols-12 lg:gap-x-12")}>
        <aside
          className={cn(
            "lg:border-primary/20 lg:sticky lg:top-[calc(var(--header-offset)+1.5rem)] lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:self-start lg:border-l lg:pl-8",
            hasToc ? "" : "hidden lg:block"
          )}
        >
          {hasToc ? (
            <div className="border-primary/20 bg-ed-bg-soft mb-10 border p-5 lg:mb-0 lg:border-0 lg:bg-transparent lg:p-0">
              <PageToc entries={toc} />
            </div>
          ) : null}
          <div className={cn("hidden lg:block", hasToc && "border-primary/20 mt-8 border-t pt-8")}>
            <PageActions hideRegister={hideRegister} />
          </div>
        </aside>
        <div className="min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-1">
          {lead}
          <div className="max-w-[70ch]">
            <MarkdownContent
              content={body}
              lang={contentLang}
              headingIds={headingIdsByLine(headings)}
            />
          </div>
          {children}
          <div className="border-primary/20 mt-12 border-t pt-8 lg:hidden">
            <PageActions hideRegister={hideRegister} />
          </div>
        </div>
      </div>
    </article>
  )
}

export { ClassicPage }
