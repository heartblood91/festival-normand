import { describe, it, expect } from "vitest"
import { htmlToMarkdown, markdownToHtml, stripLeadingTitle } from "./markdown"

describe("stripLeadingTitle", () => {
  it("drops a leading h1 that repeats the page title", () => {
    expect(stripLeadingTitle("# Mentions légales\n\n## Éditeur", "Mentions légales")).toBe(
      "## Éditeur"
    )
  })

  it("ignores case, extra spaces and leading blank lines", () => {
    expect(stripLeadingTitle("\n#  le festival \nTexte", "Le Festival")).toBe("Texte")
  })

  it("keeps a leading h1 that differs from the title", () => {
    const content = "# Autre titre\n\nTexte"
    expect(stripLeadingTitle(content, "Le Festival")).toBe(content)
  })

  it("keeps content without a leading h1", () => {
    expect(stripLeadingTitle("Texte\n# Le Festival", "Le Festival")).toBe("Texte\n# Le Festival")
  })
})

describe("htmlToMarkdown with formatted paragraphs", () => {
  it("keeps paragraphs that hold bold, italic or links apart", () => {
    expect(
      htmlToMarkdown(
        "<p>Premier <strong>gras</strong> fin.</p><p>Second <em>ital</em>.</p><p>Troisième simple.</p>"
      )
    ).toBe("Premier **gras** fin.\n\nSecond *ital*.\n\nTroisième simple.")
  })

  it("starts a list on its own line, even with editor paragraphs inside items", () => {
    expect(
      htmlToMarkdown(
        '<p>Voir <a href="https://x.fr">le site</a></p><ul><li><p>un</p></li><li><p>deux</p></li></ul><p>Fin</p>'
      )
    ).toBe("Voir [le site](https://x.fr)\n\n- un\n- deux\n\nFin")
  })
})

// What the page editor does on each save: the stored markdown becomes editor HTML,
// then markdown again.
const save = (markdown: string) => htmlToMarkdown(markdownToHtml(markdown))

const SHARE = "https://exemple.sharepoint.com/:f:/g/personal/prenom_nom_fondation_org/Ab?e=x"
const PAGE = [
  "### Différents outils",
  `Guides, affiches, etc. [sont à votre disposition](${SHARE}).`,
  "Cette vidéo vous rappelle les bonnes pratiques :",
  "https://www.youtube.com/watch?v=AH_nG_hy",
  "**Les inscriptions pour l'édition 2027 sont ouvertes jusqu'au 8 mars 2027.**",
  "[Des outils](https://exemple.fr/a?id=%2Fnormandie%5Ffondation&ga=1) pour Arts & Métiers.",
].join("\n\n")

describe("markdownToHtml and the page editor round trip", () => {
  it("keeps the underscores of link addresses and bare addresses", () => {
    const html = markdownToHtml(PAGE)
    expect(html).toContain(`<a href="${SHARE}">sont à votre disposition</a>`)
    expect(html).toContain("<p>https://www.youtube.com/watch?v=AH_nG_hy</p>")
    expect(html).not.toContain("<em>")
  })

  it("reads CRLF line endings like LF ones", () => {
    expect(markdownToHtml(PAGE.replace(/\n/g, "\r\n"))).toBe(markdownToHtml(PAGE))
    expect(markdownToHtml(PAGE).match(/<p>/g)).toHaveLength(5)
  })

  it("gives back the same page after one save or several", () => {
    expect(save(PAGE)).toBe(PAGE)
    expect(save(save(PAGE.replace(/\n/g, "\r\n")))).toBe(PAGE)
  })

  it("repairs a page stored with encoded ampersands", () => {
    expect(save("[Lien](https://x.fr/?a=1&amp;b=2) Arts &amp; Métiers")).toBe(
      "[Lien](https://x.fr/?a=1&b=2) Arts & Métiers"
    )
  })

  it("still reads emphasis, but not an underscore inside a word", () => {
    expect(markdownToHtml("_visite_ et __nuit__ dans mon_fichier_test")).toBe(
      "<p><em>visite</em> et <strong>nuit</strong> dans mon_fichier_test</p>"
    )
  })

  it("turns an image into an image, not a link", () => {
    expect(markdownToHtml("![Le château](https://x.fr/a_b_c.jpg)")).toBe(
      '<p><img src="https://x.fr/a_b_c.jpg" alt="Le château" /></p>'
    )
  })
})
