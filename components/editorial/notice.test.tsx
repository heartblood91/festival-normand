import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { Notice } from "@/components/editorial/notice"

describe("Notice", () => {
  it("has no role unless one is passed", () => {
    const html = renderToStaticMarkup(<Notice>Rien ce soir.</Notice>)
    expect(html).not.toContain("role=")
    expect(html).toContain("Rien ce soir.")
  })

  it("passes the given role through", () => {
    expect(renderToStaticMarkup(<Notice role="status">Ok</Notice>)).toContain('role="status"')
    expect(renderToStaticMarkup(<Notice role="alert">Ko</Notice>)).toContain('role="alert"')
  })

  it("styles the info tone with an amber rule", () => {
    const html = renderToStaticMarkup(<Notice>Info</Notice>)
    expect(html).toContain("border-primary")
    expect(html).not.toContain("border-red-400")
  })

  it("styles the error tone in red", () => {
    const html = renderToStaticMarkup(<Notice tone="error">Erreur</Notice>)
    expect(html).toContain("border-red-400")
    expect(html).toContain("text-red-200")
    expect(html).not.toContain("border-primary")
  })
})
