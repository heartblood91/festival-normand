import { expect, type Locator, type Page } from "@playwright/test"

export const NO_MAP = "No map: the build has no NEXT_PUBLIC_MAPBOX_TOKEN"

export const showMapButton = (scope: Page | Locator) =>
  scope.getByRole("button", { name: "Afficher la carte" })

/** Asks for the map, as a visitor must before anything reaches Mapbox. */
export const showMap = async (scope: Page | Locator) => {
  const button = showMapButton(scope)
  // A click before hydration is lost: retry until the map replaces the button.
  await expect(async () => {
    await button.click({ timeout: 2_000 })
    await expect(button).toHaveCount(0, { timeout: 2_000 })
  }).toPass({ timeout: 20_000 })
}
