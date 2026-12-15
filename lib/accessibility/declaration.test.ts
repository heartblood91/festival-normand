import { describe, expect, it } from "vitest"
import { accessibilityDeclaration, DECLARATION_DATE } from "@/lib/accessibility/declaration"

const headings = (content: string, level: number) =>
  content.split("\n").filter((line) => line.startsWith(`${"#".repeat(level)} `))

describe("accessibilityDeclaration", () => {
  it("has the six RGAA template sections, in the same order in each language", () => {
    const fr = accessibilityDeclaration("fr")
    const en = accessibilityDeclaration("en")
    expect(headings(fr.content, 2)).toEqual([
      "## État de conformité",
      "## Résultats des tests",
      "## Contenus non accessibles",
      "## Établissement de cette déclaration",
      "## Retour d'information et contact",
      "## Voies de recours",
    ])
    expect(headings(en.content, 2)).toHaveLength(6)
    expect(headings(en.content, 3)).toHaveLength(headings(fr.content, 3).length)
  })

  it("starts below the page title, so the page keeps a single h1", () => {
    for (const locale of ["fr", "en"] as const) {
      expect(headings(accessibilityDeclaration(locale).content, 1)).toEqual([])
    }
  })

  it("dates the statement and links the contact form of its own language", () => {
    expect(DECLARATION_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(accessibilityDeclaration("fr").content).toContain("le 14 décembre 2026")
    expect(accessibilityDeclaration("fr").content).toContain("](/fr/contact)")
    expect(accessibilityDeclaration("en").content).toContain("on 14 December 2026")
    expect(accessibilityDeclaration("en").content).toContain("](/en/contact)")
  })

  // Audit A07: the statement describes the tests that were actually run, nothing more.
  it("states the real scope of the tests", () => {
    const fr = accessibilityDeclaration("fr").content
    const en = accessibilityDeclaration("en").content
    expect(fr).not.toContain("Lecture par un lecteur d'écran")
    expect(fr).toContain("Aucun essai n'a encore été mené avec un lecteur d'écran")
    expect(en).toContain("No test has been carried out with a screen reader yet")
    expect(fr).toContain("24 × 24 pixels avec une souris (critère WCAG 2.5.8)")
    expect(en).toContain("24 × 24 pixels with a mouse (WCAG 2.5.8)")
    expect(fr).not.toContain("Aucune non-conformité n'est connue")
    expect(fr).toContain("(critère RGAA 1.3)")
    expect(en).toContain("(RGAA criterion 1.3)")
  })

  it("does not claim a compliance level that no audit has measured", () => {
    expect(accessibilityDeclaration("fr").content).toContain("**non conforme**")
    expect(accessibilityDeclaration("en").content).toContain("**non-compliant**")
    expect(accessibilityDeclaration("fr").content).not.toMatch(
      /partiellement conforme|totalement conforme/
    )
  })
})
