import { getRequestConfig } from "next-intl/server"
import { hasLocale } from "next-intl"
import { locales, defaultLocale } from "./config"

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale
  const locale = hasLocale(locales, requested) ? requested : defaultLocale

  return {
    locale,
    // The festival happens in Normandy: dates read the same on the server and in any browser.
    timeZone: "Europe/Paris",
    messages: (await import(`./messages/${locale}.json`)).default,
  }
})
