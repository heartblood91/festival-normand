import { MarkdownContent } from "@/components/news/markdown-content"
import { htmlToMarkdown } from "@/lib/utils/markdown"
import { isHtmlDescription } from "@/lib/events/description"

type EventDescriptionProps = {
  description: string
  /** Easy-to-read French version (FALC); null in English or when there is none. */
  descriptionFalc: string | null
  /** French page: the FALC block or its "missing" note are rendered (shown by CSS). */
  withFalc: boolean
  falcLabel: string
  falcMissing: string
}

const Description = ({ description }: { description: string }) =>
  isHtmlDescription(description) ? (
    // Edited in the admin rich-text editor: same rendering as pages and news.
    <MarkdownContent content={htmlToMarkdown(description)} variant="reading" />
  ) : (
    <div className="space-y-5">
      {description
        .split("\n")
        .filter((paragraph) => paragraph.trim().length > 0)
        .map((paragraph, i) => (
          <p key={i} className="text-ed-bone text-ev-body text-pretty break-words md:text-lg/[1.7]">
            {paragraph}
          </p>
        ))}
    </div>
  )

/**
 * The event text. The easy-to-read reading mode (`data-reading="falc"` on <html>)
 * is switched by CSS only, because the page is static: both versions are in the HTML.
 */
export const EventDescription = ({
  description,
  descriptionFalc,
  withFalc,
  falcLabel,
  falcMissing,
}: EventDescriptionProps) => {
  const falc = withFalc && descriptionFalc ? descriptionFalc : null
  return (
    <>
      {falc ? (
        <div data-falc-text="" lang="fr">
          <p className="text-primary text-ev-label mb-4 font-semibold tracking-wide uppercase">
            {falcLabel}
          </p>
          <MarkdownContent content={htmlToMarkdown(falc)} variant="reading" />
        </div>
      ) : null}
      {withFalc && !falc ? (
        <p
          data-falc-missing=""
          className="text-ed-mute text-ev-meta border-primary/15 mb-6 border-b pb-4"
        >
          {falcMissing}
        </p>
      ) : null}
      <div data-falc-replaced={falc ? "" : undefined}>
        <Description description={description} />
      </div>
    </>
  )
}
