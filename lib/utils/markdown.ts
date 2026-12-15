// An "&" that does not already start an entity such as &amp; or &#39;.
const BARE_AMPERSAND = /&(?!(?:[a-zA-Z][a-zA-Z0-9]{1,31}|#\d{1,7}|#x[0-9a-fA-F]{1,6});)/g
const KEPT = /\u0000(\d+)\u0000/g

const decodeEntities = (value: string) =>
  value.replace(
    /&(amp|quot|#39|nbsp);/g,
    (_, name: string) => ({ amp: "&", quot: '"', "#39": "'", nbsp: "\u00a0" })[name] ?? ""
  )

export const markdownToHtml = (markdown: string): string => {
  if (!markdown) return ""

  // Form posts store CRLF line endings: without this no "\n\n" is found and every
  // paragraph of a section is merged into one when the page is edited again.
  let html = markdown.replace(/\r\n?/g, "\n")

  // Escape HTML, but leave written entities alone so each save does not double them.
  html = html.replace(BARE_AMPERSAND, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

  // Blockquotes (before other patterns)
  html = html.replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>")

  // Code blocks (before other patterns) - match triple backticks
  html = html.replace(/```[\s\S]*?```/g, (match) => {
    const content = match.slice(3, -3)
    return `<pre><code>${content}</code></pre>`
  })

  // Headings
  html = html.replace(/^###### (.+)$/gm, "<h6>$1</h6>")
  html = html.replace(/^##### (.+)$/gm, "<h5>$1</h5>")
  html = html.replace(/^#### (.+)$/gm, "<h4>$1</h4>")
  html = html.replace(/^### (.+)$/gm, "<h3>$1</h3>")
  html = html.replace(/^## (.+)$/gm, "<h2>$1</h2>")
  html = html.replace(/^# (.+)$/gm, "<h1>$1</h1>")

  // Horizontal rules
  html = html.replace(/^---$/gm, "<hr />")

  // Unordered lists
  html = html.replace(/^[\*\-\+] (.+)$/gm, "<li>$1</li>")
  html = html.replace(/<li>[\s\S]*?<\/li>/g, (match) => `<ul>${match}</ul>`)

  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, "<li>$1</li>")

  // Line breaks to paragraphs (double newline = paragraph break)
  html = html
    .split("\n\n")
    .map((paragraph) => {
      paragraph = paragraph.trim()
      if (!paragraph) return ""
      if (paragraph.match(/^<[^>]+>/)) return paragraph
      return `<p>${paragraph.replace(/\n/g, "<br />")}</p>`
    })
    .join("\n")

  // Addresses and inline code are set aside before the emphasis rules, which used to
  // read the underscores of sasha_x_y in a link as italics and break the link.
  const kept: string[] = []
  const keep = (value: string) => `\u0000${kept.push(value) - 1}\u0000`
  const attribute = (value: string) => value.replace(/"/g, "&quot;")

  html = html.replace(/`(.+?)`/g, (_, code: string) => keep(`<code>${code}</code>`))
  html = html.replace(/!\[(.*?)\]\((.+?)\)/g, (_, alt: string, src: string) =>
    keep(`<img src="${attribute(src)}" alt="${attribute(alt)}" />`)
  )
  html = html.replace(
    /\[(.+?)\]\((.+?)\)/g,
    (_, text: string, href: string) => `<a href="${keep(attribute(href))}">${text}</a>`
  )
  html = html.replace(/https?:\/\/[^\s<"\u0000]+/g, (url) => keep(url))

  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
  html = html.replace(/(^|[^\p{L}\p{N}])__(.+?)__(?![\p{L}\p{N}])/gmu, "$1<strong>$2</strong>")

  // Italic (an underscore inside a word, as in snake_case, stays text)
  html = html.replace(/\*(.+?)\*/g, "<em>$1</em>")
  html = html.replace(/(^|[^\p{L}\p{N}_])_(.+?)_(?![\p{L}\p{N}_])/gmu, "$1<em>$2</em>")

  // Strikethrough
  html = html.replace(/~~(.+?)~~/g, "<s>$1</s>")

  return html.replace(KEPT, (_, index: string) => kept[Number(index)]).trim()
}

export const htmlToMarkdown = (html: string): string => {
  if (!html) return ""

  let markdown = html

  // Remove wrapper divs but preserve content
  markdown = markdown.replace(/<div[^>]*?>/g, "")
  markdown = markdown.replace(/<\/div>/g, "")

  // Bold
  markdown = markdown.replace(/<strong[^>]*?>([^<]*)<\/strong>/g, "**$1**")
  markdown = markdown.replace(/<b[^>]*?>([^<]*)<\/b>/g, "**$1**")

  // Italic
  markdown = markdown.replace(/<em[^>]*?>([^<]*)<\/em>/g, "*$1*")
  markdown = markdown.replace(/<i[^>]*?>([^<]*)<\/i>/g, "*$1*")

  // Strikethrough
  markdown = markdown.replace(/<s[^>]*?>([^<]*)<\/s>/g, "~~$1~~")
  markdown = markdown.replace(/<del[^>]*?>([^<]*)<\/del>/g, "~~$1~~")

  // Links
  markdown = markdown.replace(/<a[^>]*?href=["']([^"']*)["'][^>]*?>([^<]*)<\/a>/g, "[$2]($1)")

  // Images
  markdown = markdown.replace(
    /<img[^>]*?src=["']([^"']*)["'][^>]*?alt=["']([^"']*)["'][^>]*?\/?>/g,
    "![$2]($1)"
  )
  markdown = markdown.replace(
    /<img[^>]*?alt=["']([^"']*)["'][^>]*?src=["']([^"']*)["'][^>]*?\/?>/g,
    "![$1]($2)"
  )

  // Headings and paragraphs run after the inline marks, so a bold word or a link
  // inside a paragraph no longer keeps it from ending with a blank line.
  markdown = markdown.replace(/<h1[^>]*?>([\s\S]*?)<\/h1>/g, "# $1\n\n")
  markdown = markdown.replace(/<h2[^>]*?>([\s\S]*?)<\/h2>/g, "## $1\n\n")
  markdown = markdown.replace(/<h3[^>]*?>([\s\S]*?)<\/h3>/g, "### $1\n\n")
  markdown = markdown.replace(/<h4[^>]*?>([\s\S]*?)<\/h4>/g, "#### $1\n\n")
  markdown = markdown.replace(/<h5[^>]*?>([\s\S]*?)<\/h5>/g, "##### $1\n\n")
  markdown = markdown.replace(/<h6[^>]*?>([\s\S]*?)<\/h6>/g, "###### $1\n\n")

  // Paragraphs
  markdown = markdown.replace(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g, "$1\n\n")

  // Unordered lists
  markdown = markdown.replace(/<ul[^>]*?>([\s\S]*?)<\/ul>/g, (match, content) => {
    const items = content.match(/<li[^>]*?>([\s\S]*?)<\/li>/g) || []
    return (
      items
        .map((item: string) => {
          const text = item.replace(/<li[^>]*?>([\s\S]*?)<\/li>/g, "$1").trim()
          return `- ${text}`
        })
        .join("\n") + "\n\n"
    )
  })

  // Ordered lists
  markdown = markdown.replace(/<ol[^>]*?>([\s\S]*?)<\/ol>/g, (match, content) => {
    const items = content.match(/<li[^>]*?>([\s\S]*?)<\/li>/g) || []
    return (
      items
        .map((item: string, idx: number) => {
          const text = item.replace(/<li[^>]*?>([\s\S]*?)<\/li>/g, "$1").trim()
          return `${idx + 1}. ${text}`
        })
        .join("\n") + "\n\n"
    )
  })

  // Blockquotes
  markdown = markdown.replace(/<blockquote[^>]*?>([\s\S]*?)<\/blockquote>/g, (match, content) => {
    const text = content.trim()
    return `> ${text.replace(/\n/g, "\n> ")}\n`
  })

  // Horizontal rule
  markdown = markdown.replace(/<hr[^>]*?\/?>/g, "---\n")

  // Tables
  markdown = markdown.replace(/<table[^>]*?>([\s\S]*?)<\/table>/g, (match, content) => {
    const rows = content.match(/<tr[^>]*?>([\s\S]*?)<\/tr>/g) || []
    return (
      rows
        .map((row: string) => {
          const cells = row.match(/<(?:td|th)[^>]*?>([\s\S]*?)<\/(?:td|th)>/g) || []
          return (
            "| " +
            cells
              .map((cell: string) => {
                return cell.replace(/<(?:td|th)[^>]*?>([\s\S]*?)<\/(?:td|th)>/g, "$1").trim()
              })
              .join(" | ") +
            " |"
          )
        })
        .join("\n") + "\n"
    )
  })

  // Code blocks
  markdown = markdown.replace(/<pre[^>]*?><code[^>]*?>([\s\S]*?)<\/code><\/pre>/g, "```\n$1\n```\n")

  // Inline code
  markdown = markdown.replace(/<code[^>]*?>([^<]*)<\/code>/g, "`$1`")

  // Line breaks
  markdown = markdown.replace(/<br\s*\/?>/g, "\n")

  // Remove remaining HTML tags
  markdown = markdown.replace(/<[^>]*?>/g, "")

  // Clean up multiple spaces and newlines
  markdown = markdown.replace(/[ \t]+$/gm, "")
  markdown = markdown.replace(/\n\n\n+/g, "\n\n")

  // The editor writes & as &amp; (in text and in link addresses): decode it, or every
  // save adds one more "amp;". &lt; and &gt; stay encoded so text never becomes tags.
  return decodeEntities(markdown).trim()
}

const normalizeHeading = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase()

/**
 * Editors often start a page body with `# <title>`; the page shell already
 * renders the title as the h1, so that first heading would be read twice.
 */
export const stripLeadingTitle = (content: string, title: string): string => {
  const match = content.match(/^\s*#\s+(.+)\n?/)
  if (!match || normalizeHeading(match[1]) !== normalizeHeading(title)) return content
  return content.slice(match[0].length).trimStart()
}
