import { slugify } from "@/lib/schemas/event"

export type PageHeading = {
  id: string
  text: string
  /** Markdown # and ## render as h2, ### as h3. */
  level: 2 | 3
  /** 1-based source line, matched by the renderer to give the heading this id. */
  line: number
}

const FENCE = /^ {0,3}(```|~~~)/
const ATX_HEADING = /^ {0,3}(#{1,3})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/

/** Visible text of a heading's inline markdown: links, emphasis, code and tags removed. */
const plainText = (inline: string) =>
  inline
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/(^|\s)[*_](\S)/g, "$1$2")
    .replace(/(\S)[*_](?=\s|$|[.,;:!?])/g, "$1")
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, "$1")
    .replace(/\s+/g, " ")
    .trim()

/**
 * The h2 and h3 headings of a markdown page, in order, for its "On this page" links.
 * Ids are slugs of the text, numbered when two headings share one.
 */
export const markdownHeadings = (markdown: string): PageHeading[] => {
  const seen = new Map<string, number>()
  const headings: PageHeading[] = []
  let fenced = false
  markdown.split(/\r?\n/).forEach((source, index) => {
    if (FENCE.test(source)) {
      fenced = !fenced
      return
    }
    const match = fenced ? null : ATX_HEADING.exec(source)
    if (!match) return
    const text = plainText(match[2])
    if (!text) return
    const base = slugify(text) || "section"
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    headings.push({
      id: count === 1 ? base : `${base}-${count}`,
      text,
      level: match[1].length === 3 ? 3 : 2,
      line: index + 1,
    })
  })
  return headings
}

/** Line → id map handed to MarkdownContent so rendered headings carry the anchors. */
export const headingIdsByLine = (headings: readonly PageHeading[]) =>
  Object.fromEntries(headings.map(({ line, id }) => [line, id])) as Record<number, string>
