import type { Metadata } from "next"
import { Link } from "@/lib/i18n/routing"
import { getTranslations } from "next-intl/server"
import { ContactForm } from "@/components/contact/contact-form"
import { PageHeader } from "@/components/editorial/page-header"
import { cn } from "@/lib/utils"
import { BUTTON_SECONDARY, CONTAINER, HEADING_2, HEADING_3 } from "@/lib/ui/classes"
import { localeAlternates } from "@/lib/seo/alternates"
import { ogImages } from "@/lib/seo/og-image"

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> => {
  const { locale } = await params
  const t = await getTranslations({ locale })

  return {
    title: t("contact.title"),
    description: t("contact.subtitle"),
    openGraph: {
      title: `${t("contact.title")} — Pierres en Lumières`,
      description: t("contact.subtitle"),
      images: ogImages(),
    },
    alternates: localeAlternates(locale, `/contact`),
  }
}

const ContactPage = async () => {
  const t = await getTranslations()

  const coordinates: { label: string; lines: { text: string; href?: string }[] }[] = [
    {
      label: t("contact.coordination"),
      lines: [
        { text: "Fondation du Patrimoine" },
        { text: t("contact.delegation") },
        { text: "Château de Bénouville, BP 05" },
        { text: "14970 BÉNOUVILLE" },
      ],
    },
    {
      label: t("contact.press"),
      lines: [
        { text: "presse@pierresenlumieres.fr", href: "mailto:presse@pierresenlumieres.fr" },
        {
          text: "sasha.dechanteloup@fondation-patrimoine.org",
          href: "mailto:sasha.dechanteloup@fondation-patrimoine.org",
        },
        { text: "02 31 91 15 77", href: "tel:+33231911577" },
      ],
    },
  ]

  return (
    <div>
      <PageHeader
        title={t.rich("contact.heading", {
          accent: (chunks) => <span className="text-primary">{chunks}</span>,
        })}
        lede={t("contact.subtitle")}
      />

      <div className={cn(CONTAINER, "pb-16")}>
        <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
          <div className="max-w-2xl">
            <h2 className={cn(HEADING_2, "mb-6")}>{t("contact.formTitle")}</h2>
            <ContactForm />
          </div>

          <div>
            <h2 className={cn(HEADING_2, "mb-6")}>{t("contact.detailsTitle")}</h2>
            <div className="space-y-8">
              {coordinates.map((block) => (
                <div key={block.label}>
                  <h3 className={cn(HEADING_3, "mb-2")}>{block.label}</h3>
                  {block.lines.map((line) => (
                    <p
                      key={line.text}
                      className="text-ed-bone text-ev-meta font-sans [overflow-wrap:anywhere] tabular-nums"
                    >
                      {line.href ? (
                        <a
                          href={line.href}
                          className="hover:text-primary underline underline-offset-4 transition-colors"
                        >
                          {line.text}
                        </a>
                      ) : (
                        line.text
                      )}
                    </p>
                  ))}
                </div>
              ))}

              <div>
                <h3 className={cn(HEADING_3, "mb-2")}>{t("contact.registerTitle")}</h3>
                <p className="text-ed-bone text-ev-body mb-5">{t("contact.registerDescription")}</p>
                <Link href="/inscription" className={BUTTON_SECONDARY}>
                  {t("contact.registerCta")}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ContactPage
