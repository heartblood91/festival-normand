import { describe, expect, it } from "vitest"
import { localizeHref } from "./href"

describe("localizeHref", () => {
  it("moves site links to the active locale", () => {
    expect(localizeHref("/fr/inscription", "en")).toBe("/en/inscription")
    expect(localizeHref("/fr", "en")).toBe("/en")
    expect(localizeHref("/fr?x=1", "en")).toBe("/en?x=1")
    expect(localizeHref("/fr#top", "en")).toBe("/en#top")
    expect(localizeHref("/en/contact", "fr")).toBe("/fr/contact")
  })

  it("keeps links that already match or are not locale-prefixed", () => {
    expect(localizeHref("/fr/contact", "fr")).toBe("/fr/contact")
    expect(localizeHref("/media/abc.jpg", "en")).toBe("/media/abc.jpg")
    expect(localizeHref("/french-page", "en")).toBe("/french-page")
    expect(localizeHref("https://www.cnil.fr/fr/x", "en")).toBe("https://www.cnil.fr/fr/x")
    expect(localizeHref("mailto:a@b.fr", "en")).toBe("mailto:a@b.fr")
    expect(localizeHref(undefined, "en")).toBeUndefined()
  })
})
