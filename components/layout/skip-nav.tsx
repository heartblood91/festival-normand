import { getTranslations } from "next-intl/server"

const SkipNav = async () => {
  const t = await getTranslations()
  return (
    <>
      <a
        href="#main-content"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:inline-flex focus:min-h-11 focus:items-center focus:px-4 focus:font-sans focus:text-base focus:font-semibold"
      >
        {t("a11y.skipToContent")}
      </a>
      <a
        href="#footer-nav"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:inline-flex focus:min-h-11 focus:items-center focus:px-4 focus:font-sans focus:text-base focus:font-semibold"
      >
        {t("a11y.skipToFooter")}
      </a>
    </>
  )
}

export { SkipNav }
