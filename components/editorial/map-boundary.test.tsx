import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { NextIntlClientProvider } from "next-intl"
import { MapBoundary } from "@/components/editorial/map-boundary"
import messages from "@/lib/i18n/messages/fr.json"

const render = (boundary: MapBoundary) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="fr" messages={messages}>
      {boundary.render()}
    </NextIntlClientProvider>
  )

describe("MapBoundary", () => {
  it("renders the map while it works", () => {
    expect(render(new MapBoundary({ children: <div id="map" /> }))).toBe('<div id="map"></div>')
  })

  it("replaces a map that failed to start with a notice", () => {
    const boundary = new MapBoundary({ children: <div id="map" /> })
    boundary.state = MapBoundary.getDerivedStateFromError()
    const html = render(boundary)
    expect(html).not.toContain('id="map"')
    expect(html).toContain("La carte ne peut pas s&#x27;afficher")
  })
})
