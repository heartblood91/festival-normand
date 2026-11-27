import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { CONTAINER } from "@/lib/ui/classes"
import { MarkdownContent } from "@/components/news/markdown-content"
import { Breadcrumb } from "@/components/editorial/breadcrumb"
import { PageHeader } from "@/components/editorial/page-header"
import { stripLeadingTitle } from "@/lib/utils/markdown"

type ClassicPageProps = {
  title: string
  content: string
  /** Rendered before the markdown body (e.g. the actions a visitor came for) */
  lead?: ReactNode
  /** Rendered after the markdown body */
  children?: ReactNode
}

// Shared editorial shell for long-form markdown pages
// (festival, inscription, legal notice, accessibility statement).
const ClassicPage = ({ title, content, lead, children }: ClassicPageProps) => (
  <article>
    <Breadcrumb items={[{ label: title }]} />
    <PageHeader title={title} />
    <div className={cn(CONTAINER, "pb-16")}>
      <div className="max-w-[65ch]">
        {lead}
        <MarkdownContent content={stripLeadingTitle(content, title)} />
        {children}
      </div>
    </div>
  </article>
)

export { ClassicPage }
