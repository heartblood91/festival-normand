import { createHash } from "node:crypto"
import { descriptionToPlainText } from "@/lib/events/description"

/**
 * Easy-to-read (FALC) descriptions are a small HTML fragment: paragraphs, one flat bullet
 * list level and bold. Whatever the AI or the editor sends is rebuilt from that allowlist;
 * the public page then renders it through the same sanitizer as every description.
 */

// Blocks dropped with their content: never text a reader should see.
const DROPPED_BLOCKS =
  /<(script|style|iframe|template|object|noscript|textarea|title|head|svg|math|select)\b[\s\S]*?<\/\1\s*>/gi
const COMMENTS = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\?[\s\S]*?\?>/g
// A tag whose quoted attribute values may contain ">".
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(?:"[^"]*"|'[^']*'|[^'">])*>/g
const ENTITY = /^&(?:#\d{1,7}|#x[0-9a-fA-F]{1,6}|[a-zA-Z][a-zA-Z0-9]{1,31});/

// Tags that end a paragraph (or, inside a list item, only separate words).
const BOUNDARY_TAGS = new Set([
  "p",
  "div",
  "br",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "section",
  "article",
  "header",
  "footer",
  "table",
  "tr",
  "td",
  "th",
  "pre",
])

const escapeText = (text: string): string =>
  text
    .replace(/&/g, (amp, offset: number, whole: string) =>
      ENTITY.test(whole.slice(offset)) ? amp : "&amp;"
    )
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")

const hasText = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|&#160;/g, " ")
    .trim().length > 0

/** Keeps only <p>, <ul><li> and <strong>, without attributes; "" when nothing readable is left. */
export const cleanFalcHtml = (html: string): string => {
  if (!html) return ""
  const source = html.replace(COMMENTS, "").replace(DROPPED_BLOCKS, " ")

  const blocks: string[] = []
  let listItems: string[] | null = null
  let listDepth = 0
  let inItem = false
  let strongOpen = false
  let buffer = ""

  const closeList = () => {
    if (listItems && listItems.length > 0) {
      blocks.push(`<ul>${listItems.map((item) => `<li>${item}</li>`).join("")}</ul>`)
    }
    listItems = null
  }

  const flush = () => {
    if (strongOpen) {
      buffer += "</strong>"
      strongOpen = false
    }
    const content = buffer
      .replace(/<strong>(\s*)<\/strong>/g, "$1")
      .replace(/\s+/g, " ")
      .trim()
    buffer = ""
    if (!hasText(content)) return
    if (listItems && (listDepth > 0 || inItem)) {
      listItems.push(content)
    } else {
      closeList()
      blocks.push(`<p>${content}</p>`)
    }
  }

  let cursor = 0
  for (const match of source.matchAll(TAG)) {
    buffer += escapeText(source.slice(cursor, match.index))
    cursor = match.index + match[0].length
    const closing = match[1] === "/"
    const name = match[2].toLowerCase()

    if (name === "strong" || name === "b") {
      if (!closing && !strongOpen) {
        buffer += "<strong>"
        strongOpen = true
      } else if (closing && strongOpen) {
        buffer += "</strong>"
        strongOpen = false
      }
    } else if (name === "ul" || name === "ol") {
      flush()
      if (closing) {
        listDepth = Math.max(0, listDepth - 1)
        if (listDepth === 0) {
          inItem = false
          closeList()
        }
      } else {
        listDepth += 1
        listItems ??= []
      }
    } else if (name === "li") {
      flush()
      inItem = !closing
      if (!closing) listItems ??= []
    } else if (BOUNDARY_TAGS.has(name)) {
      if (inItem) buffer += " "
      else flush()
    }
    // Any other tag (links, emphasis, spans…) is dropped; its text stays.
  }
  buffer += escapeText(source.slice(cursor))
  flush()
  closeList()

  return blocks.join("")
}

/** Readable text of a stored FALC fragment, for comparisons and checks. */
export const falcPlainText = (html: string): string => descriptionToPlainText(cleanFalcHtml(html))

/**
 * Fingerprint of the French description a FALC version was written from. Only the words
 * count: re-formatting the description does not mark its FALC version as outdated.
 */
export const falcSourceHash = (descriptionFr: string): string =>
  createHash("sha256").update(descriptionToPlainText(descriptionFr)).digest("hex").slice(0, 32)

/** True when the French description changed since its FALC version was written. A version
 * without a recorded source (seeded or imported) is not flagged. */
export const isFalcOutdated = (event: {
  descriptionFr: string
  descriptionFalc: string | null
  descriptionFalcSourceHash: string | null
}): boolean =>
  !!event.descriptionFalc &&
  !!event.descriptionFalcSourceHash &&
  event.descriptionFalcSourceHash !== falcSourceHash(event.descriptionFr)

/** Source of a FALC version written from a description that has changed since. */
export const FALC_SOURCE_UNKNOWN = "unknown"

type StoredFalc = { descriptionFalc: string | null; descriptionFalcSourceHash: string | null }

/**
 * What an editor save writes. `upToDate` is the form's word that the FALC version matches the
 * French description being saved (generated from it, or kept by the editor); otherwise the
 * stored source stays, so the admin keeps flagging a version written from an older text.
 */
export const planFalcSave = ({
  submitted,
  upToDate,
  descriptionFr,
  current,
}: {
  /** Absent when the form has no FALC field: the stored version is kept. */
  submitted: string | undefined
  upToDate: boolean
  descriptionFr: string
  current: StoredFalc | null
}): Partial<StoredFalc> => {
  if (submitted === undefined) return {}
  const html = cleanFalcHtml(submitted)
  if (!html) return { descriptionFalc: null, descriptionFalcSourceHash: null }
  return {
    descriptionFalc: html,
    descriptionFalcSourceHash: upToDate
      ? falcSourceHash(descriptionFr)
      : (current?.descriptionFalcSourceHash ?? FALC_SOURCE_UNKNOWN),
  }
}
