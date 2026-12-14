import { describe, expect, it } from "vitest"
import {
  FALC_SOURCE_UNKNOWN,
  cleanFalcHtml,
  falcPlainText,
  falcSourceHash,
  isFalcOutdated,
  planFalcSave,
} from "./falc"

describe("cleanFalcHtml", () => {
  it("keeps paragraphs, one list level and bold", () => {
    const html =
      "<p>Vous pouvez visiter <strong>l'abbaye</strong>.</p><ul><li><strong>Quand :</strong> samedi</li><li>Prix : gratuit</li></ul>"
    expect(cleanFalcHtml(html)).toBe(html)
  })

  it("drops attributes, scripts, styles, comments and event handlers", () => {
    const html =
      '<p class="x" onclick="alert(1)">Bonjour<script>alert(1)</script></p><style>p{}</style><!-- note --><p style="color:red">Suite</p>'
    expect(cleanFalcHtml(html)).toBe("<p>Bonjour</p><p>Suite</p>")
  })

  it("keeps the text of other inline tags and removes their markup", () => {
    expect(
      cleanFalcHtml('<p>Un <a href="javascript:alert(1)">lien</a> et <em>un</em> mot</p>')
    ).toBe("<p>Un lien et un mot</p>")
  })

  it("turns headings, divs and line breaks into paragraphs", () => {
    expect(cleanFalcHtml("<h2>Titre</h2><div>Un<br>Deux</div>")).toBe(
      "<p>Titre</p><p>Un</p><p>Deux</p>"
    )
  })

  it("maps b to strong and ol to ul, and flattens nested lists", () => {
    expect(cleanFalcHtml("<ol><li><b>A</b><ul><li>B</li></ul></li><li>C</li></ol>")).toBe(
      "<ul><li><strong>A</strong></li><li>B</li><li>C</li></ul>"
    )
  })

  it("unwraps paragraphs inside list items", () => {
    expect(cleanFalcHtml("<ul><li><p>Quand :</p><p>samedi</p></li></ul>")).toBe(
      "<ul><li>Quand : samedi</li></ul>"
    )
  })

  it("wraps loose text and loose list items", () => {
    expect(cleanFalcHtml("Bonjour<li>Un</li><li>Deux</li>Fin")).toBe(
      "<p>Bonjour</p><ul><li>Un</li><li>Deux</li></ul><p>Fin</p>"
    )
  })

  it("closes an unclosed bold and removes empty elements", () => {
    expect(
      cleanFalcHtml("<p><strong>Gras</p><p> </p><ul><li></li></ul><p><strong></strong>x</p>")
    ).toBe("<p><strong>Gras</strong></p><p>x</p>")
  })

  it("escapes stray brackets and bare ampersands, keeps entities", () => {
    expect(cleanFalcHtml("<p>3 < 5 & 6 > 2 &amp; &eacute;t&#233;</p>")).toBe(
      "<p>3 &lt; 5 &amp; 6 &gt; 2 &amp; &eacute;t&#233;</p>"
    )
  })

  it("does not let a quoted '>' end a tag early", () => {
    expect(cleanFalcHtml('<p title="a>b">Texte</p>')).toBe("<p>Texte</p>")
  })

  it("returns an empty string when nothing readable is left", () => {
    expect(cleanFalcHtml("")).toBe("")
    expect(cleanFalcHtml("<script>alert(1)</script><p>  </p>")).toBe("")
  })
})

describe("falcPlainText", () => {
  it("gives the readable text", () => {
    expect(falcPlainText("<p>Un</p><ul><li>Deux &amp; trois</li></ul>")).toBe("Un Deux & trois")
  })
})

describe("falcSourceHash / isFalcOutdated", () => {
  const description = "<p>L'abbaye s'illumine.</p>"

  it("ignores formatting changes", () => {
    expect(falcSourceHash(description)).toBe(falcSourceHash("L'abbaye   s'illumine."))
    expect(falcSourceHash(description)).not.toBe(falcSourceHash("L'abbaye s'éclaire."))
  })

  it("flags a FALC version written from another description", () => {
    const base = { descriptionFalc: "<p>Texte</p>", descriptionFr: description }
    expect(
      isFalcOutdated({ ...base, descriptionFalcSourceHash: falcSourceHash(description) })
    ).toBe(false)
    expect(isFalcOutdated({ ...base, descriptionFalcSourceHash: falcSourceHash("Autre") })).toBe(
      true
    )
    expect(isFalcOutdated({ ...base, descriptionFalcSourceHash: null })).toBe(false)
    expect(
      isFalcOutdated({ ...base, descriptionFalc: null, descriptionFalcSourceHash: "abc" })
    ).toBe(false)
  })
})

describe("planFalcSave", () => {
  const descriptionFr = "<p>L'abbaye s'illumine.</p>"
  const stored = { descriptionFalc: "<p>Ancien texte</p>", descriptionFalcSourceHash: "old" }

  it("keeps the stored version when the form has no FALC field", () => {
    expect(
      planFalcSave({ submitted: undefined, upToDate: true, descriptionFr, current: stored })
    ).toEqual({})
  })

  it("clears both columns when the editor empties the field", () => {
    expect(
      planFalcSave({ submitted: "<p></p>", upToDate: true, descriptionFr, current: stored })
    ).toEqual({ descriptionFalc: null, descriptionFalcSourceHash: null })
  })

  it("cleans the HTML and records the description it matches", () => {
    expect(
      planFalcSave({
        submitted: '<p class="x">Nouveau <em>texte</em></p>',
        upToDate: true,
        descriptionFr,
        current: stored,
      })
    ).toEqual({
      descriptionFalc: "<p>Nouveau texte</p>",
      descriptionFalcSourceHash: falcSourceHash(descriptionFr),
    })
  })

  it("keeps the old source when the form says the version is not up to date", () => {
    expect(
      planFalcSave({ submitted: "<p>Texte</p>", upToDate: false, descriptionFr, current: stored })
    ).toMatchObject({ descriptionFalcSourceHash: "old" })
    const created = planFalcSave({
      submitted: "<p>Texte</p>",
      upToDate: false,
      descriptionFr,
      current: null,
    })
    expect(created.descriptionFalcSourceHash).toBe(FALC_SOURCE_UNKNOWN)
    expect(
      isFalcOutdated({
        descriptionFr,
        descriptionFalc: "<p>Texte</p>",
        descriptionFalcSourceHash: FALC_SOURCE_UNKNOWN,
      })
    ).toBe(true)
  })
})
