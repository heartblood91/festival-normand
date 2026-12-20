import { Link } from "@/lib/i18n/routing"
import { getTranslations } from "next-intl/server"
import { ArrowRight, Facebook, Instagram } from "lucide-react"
import { NAV_ITEMS, SOCIAL_LINKS } from "@/lib/navigation"
import { getGalleryYears } from "@/lib/queries/gallery"
import { CookiePreferencesFooterItem } from "@/components/cookies/cookie-preferences-footer-item"
import { FestivalLogo } from "@/components/editorial/festival-logo"
import { MakerCredit } from "@/packages/maker-credit/src"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, CONTAINER, ICON_BUTTON } from "@/lib/ui/classes"

const FOOTER_LINK =
  "text-ed-bone hover:text-primary text-ev-meta inline-flex min-h-11 items-center font-sans underline-offset-4 hover:underline md:pointer-fine:min-h-8"
const FOOTER_HEADING = "text-foreground text-ev-meta mb-4 font-sans font-semibold"

type FooterProps = {
  editionDates: string
}

const Footer = async ({ editionDates }: FooterProps) => {
  const [t, galleryYears] = await Promise.all([getTranslations(), getGalleryYears()])
  const year = new Date().getFullYear()

  return (
    <footer className="bg-ed-bg-deep border-primary/25 border-t print:hidden">
      <div className={cn(CONTAINER, "py-14 md:py-16")}>
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          {/* Brand */}
          <div className="flex flex-col gap-4">
            <Link
              href="/"
              className="text-foreground hover:text-primary inline-flex min-h-11 items-center gap-3 transition-colors"
            >
              <FestivalLogo className="h-7 w-auto" />
              <span className="font-display text-xl font-medium">
                {t("meta.festivalName")}
                <span className="sr-only"> — {t("a11y.backToHome")}</span>
              </span>
            </Link>
            <p className="text-ed-bone text-ev-meta max-w-sm font-sans">
              {t("footer.description")} {editionDates}.
            </p>
            <div className="mt-1 flex items-center gap-2">
              <a
                href={SOCIAL_LINKS.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className={ICON_BUTTON}
                aria-label={`Facebook ${t("a11y.newTab")}`}
              >
                <Facebook className="size-5" aria-hidden="true" />
              </a>
              <a
                href={SOCIAL_LINKS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className={ICON_BUTTON}
                aria-label={`Instagram ${t("a11y.newTab")}`}
              >
                <Instagram className="size-5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Navigation */}
          <div>
            <h2 className={FOOTER_HEADING}>{t("footer.navigation")}</h2>
            <nav id="footer-nav" aria-label={t("a11y.footerNav")}>
              <ul className="flex flex-col md:pointer-fine:gap-1">
                {NAV_ITEMS.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={FOOTER_LINK}>
                      {t(`nav.${item.key}`)}
                    </Link>
                  </li>
                ))}
                {galleryYears.length > 0 && (
                  <li>
                    <Link href="/retour-en-images" className={FOOTER_LINK}>
                      {t("gallery.footerLink")}
                    </Link>
                  </li>
                )}
                <li>
                  <Link href="/mentions-legales" className={FOOTER_LINK}>
                    {t("nav.legalNotice")}
                  </Link>
                </li>
                <li>
                  <Link href="/accessibilite" className={FOOTER_LINK}>
                    {t("nav.accessibility")}
                  </Link>
                </li>
                <CookiePreferencesFooterItem />
              </ul>
            </nav>
          </div>

          {/* Contact */}
          <div>
            <h2 className={FOOTER_HEADING}>{t("footer.contact")}</h2>
            <p className="text-ed-bone text-ev-meta font-sans">{t("footer.contactQuestion")}</p>
            <Link href="/contact" className={cn(BUTTON_QUIET, "mt-2")}>
              {t("footer.contactCta")}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="border-primary/20 mt-12 flex flex-col gap-3 border-t pt-7 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ed-mute text-ev-meta font-sans">{t("footer.copyright", { year })}</p>
          <p className="text-ed-mute text-ev-meta font-sans">{t("footer.organizers")}</p>
        </div>

        <MakerCredit
          name="Cédric Freret"
          url="https://cedric-freret.fr/"
          role={t("footer.creditRole")}
          prefix={t("footer.creditPrefix")}
          links={[{ label: "LinkedIn", href: "https://www.linkedin.com/in/cedric-freret" }]}
          theme={{ text: "var(--ed-mute)", accent: "var(--primary)" }}
          fontSize={13}
          className="mt-4 sm:text-right"
        />
      </div>
    </footer>
  )
}

export { Footer }
