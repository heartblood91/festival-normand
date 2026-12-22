import type { Metadata } from "next"
import { hasLocale } from "next-intl"
import { setRequestLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import { DemoNotice } from "@/components/demo/demo-notice"
import { HomeContent } from "@/components/home/home-content"
import { PublicShell } from "@/components/layout/public-shell"
import { demoScene, isDemoMoment } from "@/lib/demo/moments"
import { isDemoSite } from "@/lib/demo/site"
import { locales } from "@/lib/i18n/config"
import { getCurrentEdition } from "@/lib/queries/edition"

// SITE_INDEXING is only known at run time: a static page would freeze the build's answer.
export const dynamic = "force-dynamic"

export const metadata: Metadata = { title: "Démonstration" }

type DemoMomentPageProps = {
  params: Promise<{ locale: string; moment: string }>
}

const DemoMomentPage = async ({ params }: DemoMomentPageProps) => {
  const { locale, moment } = await params
  if (!isDemoSite() || !hasLocale(locales, locale) || !isDemoMoment(moment)) notFound()
  setRequestLocale(locale)
  const { edition, mode, tonight, notice } = demoScene(moment, await getCurrentEdition())

  return (
    <PublicShell locale={locale} edition={edition} mode={mode}>
      <DemoNotice>{notice}</DemoNotice>
      <HomeContent locale={locale} edition={edition} mode={mode} tonight={tonight} />
    </PublicShell>
  )
}

export default DemoMomentPage
