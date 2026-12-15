import { describe, expect, it } from "vitest"
import { headingIdsByLine, markdownHeadings } from "@/lib/utils/markdown-headings"

describe("markdownHeadings", () => {
  it("lists # and ## as h2 and ### as h3, with their source line", () => {
    const markdown = [
      "Intro.",
      "",
      "## Pierres en Lumières dans les départements normands",
      "",
      "### Calvados",
      "Texte.",
      "#### Détail",
      "### Seine-Maritime ##",
    ].join("\n")
    expect(markdownHeadings(markdown)).toEqual([
      {
        id: "pierres-en-lumieres-dans-les-departements-normands",
        text: "Pierres en Lumières dans les départements normands",
        level: 2,
        line: 3,
      },
      { id: "calvados", text: "Calvados", level: 3, line: 5 },
      { id: "seine-maritime", text: "Seine-Maritime", level: 3, line: 8 },
    ])
  })

  it("keeps the visible text of links and emphasis, and numbers repeated slugs", () => {
    const markdown = "# **Éditeur**\n\n## [Contact](/contact) _direct_\n\n## Éditeur\r\n## Editeur"
    expect(markdownHeadings(markdown).map(({ id, text, line }) => [id, text, line])).toEqual([
      ["editeur", "Éditeur", 1],
      ["contact-direct", "Contact direct", 3],
      ["editeur-2", "Éditeur", 5],
      ["editeur-3", "Editeur", 6],
    ])
  })

  it("ignores headings inside code fences, indented code and quotes", () => {
    const markdown = "```\n## Pas un titre\n```\n    ## Code\n> ## Citation\n## Vrai titre"
    expect(markdownHeadings(markdown).map(({ text }) => text)).toEqual(["Vrai titre"])
  })

  it("maps each source line to its id", () => {
    expect(headingIdsByLine(markdownHeadings("## Un\n\n### Deux"))).toEqual({ 1: "un", 3: "deux" })
  })
})
