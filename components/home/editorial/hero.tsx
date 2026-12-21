import { getTranslations, getLocale } from "next-intl/server"
import { Link } from "@/lib/i18n/routing"
import type { Locale } from "@/lib/i18n/config"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/lib/ui/classes"
import {
  editionKicker,
  type Edition,
  type EditionMode,
  type FestivalNight,
} from "@/lib/festival/edition"
import { heroVideoSrc } from "@/lib/festival/hero-video"
import { HeroVideoBg } from "@/components/home/editorial/hero-video-bg"

type HeroProps = {
  edition: Edition
  mode: EditionMode
  countdownDays: number
  /** Night under way during the festival, null otherwise. */
  tonight: FestivalNight | null
}

const Hero = async ({ edition, mode, countdownDays, tonight }: HeroProps) => {
  const t = await getTranslations()
  const locale = (await getLocale()) as Locale

  const status =
    mode === "bilan"
      ? t("editorial.pastStatus", { year: edition.year, nextYear: edition.year + 1 })
      : tonight
        ? t("editorial.liveStatus")
        : t.rich("editorial.upcomingStatus", {
            days: countdownDays,
            n: () => (
              <span data-testid="hero-countdown" data-value={countdownDays}>
                {countdownDays}
              </span>
            ),
          })

  return (
    <section
      className="relative isolate grid grid-cols-1 overflow-hidden text-center"
      aria-label={t("hero.badge")}
    >
      <HeroVideoBg src={heroVideoSrc()} />
      {/* readability overlays */}
      <div
        className="from-ed-bg-deep/85 via-ed-bg-deep/45 to-ed-bg-deep absolute inset-0 -z-[1] bg-gradient-to-b"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 -z-[1] [background:radial-gradient(ellipse_at_center,transparent_30%,var(--ed-bg-deep)_100%)]"
        aria-hidden="true"
      />

      {/* Keeps the hero at least 16:9 so the whole video frame shows, as on the former site */}
      <div className="aspect-video w-full [grid-area:1/1]" aria-hidden="true" />

      <div className="relative mx-auto max-w-4xl self-center px-4 pt-12 pb-14 [grid-area:1/1] md:px-6 md:pt-16 md:pb-20 lg:pt-20 lg:pb-24">
        <h1 className="text-foreground font-display text-[clamp(2.75rem,8vw,7rem)] leading-[0.95] font-normal tracking-[-0.025em] text-balance">
          Pierres en <span className="text-primary italic">Lumières</span>
        </h1>

        <p
          data-testid="hero-kicker"
          className="text-foreground mt-5 font-sans text-lg font-semibold md:text-2xl"
        >
          {editionKicker(edition, mode, locale)}
        </p>

        <p className="text-ed-bone text-ev-body mx-auto mt-3 max-w-xl text-pretty md:text-lg/[1.7]">
          {t("hero.subtitle")}
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {tonight ? (
            <Link href={`/evenements?date=${tonight.code}`} className={BUTTON_PRIMARY}>
              {t("editorial.tonightProgramme")}
            </Link>
          ) : (
            <Link href="/evenements" className={BUTTON_PRIMARY}>
              {t("editorial.discoverProgramme")}
            </Link>
          )}
          <Link
            href="/evenements?view=map"
            className={cn(BUTTON_SECONDARY, "bg-ed-bg-deep/70 backdrop-blur-sm")}
          >
            {t("editorial.viewMap")}
          </Link>
        </div>

        <p className="text-ed-bone text-ev-meta mt-6">{status}</p>
      </div>
    </section>
  )
}

export { Hero }
