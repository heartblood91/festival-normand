import { expect, type Locator } from "@playwright/test"

// A toggle clicked before hydration does nothing: retry until it is pressed.
export const pressUntilOn = async (button: Locator) => {
  await expect(async () => {
    if ((await button.getAttribute("aria-pressed")) !== "true") await button.click()
    await expect(button).toHaveAttribute("aria-pressed", "true", { timeout: 2_000 })
  }).toPass({ timeout: 30_000 })
}
