import { getTranslations } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import { Marker } from "@/components/editorial/primitives"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/lib/ui/classes"

// Rendered inside the public layout: header, skip links and footer stay available.
const PublicNotFound = async () => {
  const t = await getTranslations("notFound")

  return (
    <div className="bg-background flex min-h-[70vh] items-center justify-center px-4 py-20 md:px-6">
      <title>{`${t("metaTitle")} | Pierres en Lumières`}</title>
      <div className="mx-auto max-w-2xl text-center">
        <Marker className="mb-5">{t("marker")}</Marker>
        <h1 className="text-foreground font-display text-[clamp(2.75rem,9vw,6rem)] leading-[0.95] font-normal tracking-[-0.025em] italic">
          {t("title")}
        </h1>
        <p className="text-ed-bone text-ev-body mx-auto mt-7 max-w-xl">{t("text")}</p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/" className={cn(BUTTON_PRIMARY, "w-full sm:w-auto")}>
            {t("home")}
          </Link>
          <Link href="/evenements" className={cn(BUTTON_SECONDARY, "w-full sm:w-auto")}>
            {t("programme")}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default PublicNotFound
