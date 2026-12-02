import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { PageHeader } from "@/components/editorial/page-header"
import { cn } from "@/lib/utils"
import { CONTAINER } from "@/lib/ui/classes"
import { SurveyForm } from "@/components/survey/survey-form"
import { getPublishedSurvey } from "@/lib/queries/surveys"
import type { Locale } from "@/lib/i18n/config"
import { localeAlternates } from "@/lib/seo/alternates"

export const revalidate = 86400

type SurveyPageProps = {
  params: Promise<{ locale: string; slug: string }>
}

export const generateMetadata = async ({ params }: SurveyPageProps): Promise<Metadata> => {
  const { locale, slug } = (await params) as { locale: Locale; slug: string }
  const survey = await getPublishedSurvey(slug, locale)
  const t = await getTranslations({ locale, namespace: "survey" })
  return {
    title: survey?.title ?? t("printTitle"),
    description: survey?.intro || undefined,
    // A survey is reached by its QR code or link, not by search.
    robots: { index: false, follow: true },
    alternates: localeAlternates(locale, `/questionnaire/${slug}`),
  }
}

const SurveyPage = async ({ params }: SurveyPageProps) => {
  const { locale, slug } = (await params) as { locale: Locale; slug: string }
  const survey = await getPublishedSurvey(slug, locale)
  if (!survey) notFound()

  return (
    <div>
      <PageHeader
        title={survey.title}
        lede={
          survey.intro ? <span className="whitespace-pre-line">{survey.intro}</span> : undefined
        }
      />
      <div className={cn(CONTAINER, "pb-16")}>
        <div className="max-w-3xl">
          <SurveyForm survey={survey} locale={locale} />
        </div>
      </div>
    </div>
  )
}

export default SurveyPage
