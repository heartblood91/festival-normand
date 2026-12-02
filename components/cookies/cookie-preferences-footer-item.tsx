"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"

const posthogToken =
  process.env.NEXT_PUBLIC_POSTHOG_KEY || process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN

const isLocalHost = () =>
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)

const CookiePreferencesFooterItem = () => {
  const t = useTranslations("footer")
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    setIsVisible(Boolean(posthogToken) && !isLocalHost())
  }, [])

  if (!isVisible) {
    return null
  }

  return (
    <li>
      <button
        type="button"
        className="text-ed-bone hover:text-primary text-ev-meta inline-flex min-h-11 cursor-pointer items-center text-left font-sans underline-offset-4 hover:underline md:pointer-fine:min-h-8"
        data-cookie-preferences
      >
        {t("manageCookies")}
      </button>
    </li>
  )
}

export { CookiePreferencesFooterItem }
