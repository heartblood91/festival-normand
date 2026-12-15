import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { NextIntlClientProvider } from "next-intl"
import { MarkdownContent } from "@/components/news/markdown-content"
import fr from "@/lib/i18n/messages/fr.json"
import en from "@/lib/i18n/messages/en.json"
import { htmlToMarkdown } from "@/lib/utils/markdown"
import { headingIdsByLine, markdownHeadings } from "@/lib/utils/markdown-headings"

const render = (content: string, locale: "fr" | "en" = "fr") =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={locale === "fr" ? fr : en}>
      <MarkdownContent content={content} />
    </NextIntlClientProvider>
  )

describe("MarkdownContent editor blocks", () => {
  it("renders a callout as a labelled note", () => {
    const html = render(
      '<div data-block="callout" data-variant="important"><p>Réservation obligatoire.</p></div>'
    )
    expect(html).toContain('role="note"')
    expect(html).toContain('aria-label="Important"')
    expect(html).toContain("Réservation obligatoire.")
  })

  it("falls back to the info variant and translates its label", () => {
    const html = render('<div data-block="callout" data-variant="bogus"><p>Free.</p></div>', "en")
    expect(html).toContain('aria-label="Note"')
    expect(html).toContain('data-variant="info"')
  })

  it("renders a call-to-action as a button-styled link announcing a new tab", () => {
    const html = render(
      '<p data-block="cta"><a href="https://forms.test/inscription" data-block="cta-link">S\'inscrire</a></p>'
    )
    expect(html).toMatch(
      /<a href="https:\/\/forms\.test\/inscription" data-block="cta-link"[^>]*target="_blank"/
    )
    expect(html).toContain("min-h-12")
    expect(html).toContain("(nouvel onglet)")
    expect(html).not.toMatch(/<p[^>]*><a[^>]*cta-link/)
  })

  it("keeps internal call-to-action links in the same tab", () => {
    const html = render(
      '<p data-block="cta"><a href="/fr/evenements" data-block="cta-link">Programme</a></p>'
    )
    expect(html).not.toContain("_blank")
    expect(html).not.toContain("nouvel onglet")
  })

  it("strips javascript: targets from call-to-action links", () => {
    const html = render(
      '<p data-block="cta"><a href="javascript:alert(1)" data-block="cta-link">Piège</a></p>'
    )
    expect(html).not.toContain("javascript:")
  })

  it("leaves plain divs and paragraphs untouched", () => {
    const html = render("<div><p>Texte</p></div>")
    expect(html).not.toContain('role="note"')
    expect(html).toContain("Texte")
  })
})

describe("MarkdownContent reading rules", () => {
  it("captions an image with its Markdown title, not its alt", () => {
    const html = render('![Façade](/x.jpg "Le château la nuit")')
    expect(html).toContain("<figcaption")
    expect(html).toContain("Le château la nuit")
    expect(html).toContain('alt="Façade"')
  })

  it("adds no caption to an image without a title", () => {
    expect(render("![Façade](/x.jpg)")).not.toContain("<figcaption")
  })

  it("names an untitled embed in the page language", () => {
    const html = render('<iframe src="https://maps.test/embed"></iframe>', "en")
    expect(html).toContain('title="Embedded content"')
  })

  it("keeps body text in Inter, without light weight or capitals", () => {
    const html = render("# Titre\n\nTexte.\n\n> Citation")
    expect(html).not.toMatch(/font-serif|font-light|uppercase|italic/)
  })
})

describe("MarkdownContent sanitizing", () => {
  it.each([
    ["a script tag", "<p>Bonjour</p><script>alert(1)</script>"],
    ["an event handler", '<img src="/x.jpg" alt="" onerror="alert(1)">'],
    ["a javascript: link", '<a href="javascript:alert(1)">Lien</a>'],
    ["a javascript: embed", '<iframe src="javascript:alert(1)"></iframe>'],
    [
      "a data: embed",
      '<iframe srcdoc="<script>alert(1)</script>" src="data:text/html,x"></iframe>',
    ],
    ["an svg payload", '<svg><animate onbegin="alert(1)" attributeName="x"/></svg>'],
  ])("drops %s", (_, content) => {
    const html = render(content)
    expect(html).not.toMatch(/<script|onerror|onbegin|javascript:|data:text|srcdoc|<svg/i)
  })

  it("drops a script hidden in nested tags of an imported description", () => {
    const html = render(htmlToMarkdown("<p>Visite</p><scr<b></b>ipt>alert(1)</scr<b></b>ipt>"))
    expect(html).not.toContain("<script")
  })

  it("keeps the editor's tables, underline and embeds", () => {
    const html = render(
      "<p><u>Souligné</u></p>" +
        "<table><tbody><tr><td>Case</td></tr></tbody></table>" +
        '<iframe src="https://maps.test/embed"></iframe>'
    )
    expect(html).toContain("<u>Souligné</u>")
    expect(html).toContain("<td>Case</td>")
    expect(html).toMatch(/<iframe src="https:\/\/maps\.test\/embed"[^>]*sandbox=/)
  })

  it("drops inline styles", () => {
    const html = render('<div style="position:fixed;inset:0">Plein écran</div>')
    expect(html).not.toContain("position")
  })
})

describe("MarkdownContent heading anchors", () => {
  const renderAnchored = (content: string) =>
    renderToStaticMarkup(
      <NextIntlClientProvider locale="fr" messages={fr}>
        <MarkdownContent
          content={content}
          headingIds={headingIdsByLine(markdownHeadings(content))}
        />
      </NextIntlClientProvider>
    )

  it("gives h2 and h3 the ids of the page's table of contents", () => {
    const html = renderAnchored(
      "Intro avec <u>du HTML</u>.\n\n# Éditeur\n\nTexte.\n\n<p>Bloc brut</p>\n\n### **Calvados**\n\n## Éditeur"
    )
    expect(html).toContain('<h2 id="editeur"')
    expect(html).toContain('<h3 id="calvados"')
    expect(html).toContain('<h2 id="editeur-2"')
  })

  it("renders headings without ids when no table of contents is given", () => {
    expect(render("## Éditeur")).not.toContain("id=")
  })
})
