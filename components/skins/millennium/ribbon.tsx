import { ArrowRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { millenniumCopy } from "@/components/skins/millennium/copy"
import type { SkinSlotProps } from "@/components/skins/types"

const EXAMPLE_LOGO = "/themes/millennium-emblem.svg"

/** Heraldic red band above the header; scrolls away with the page. */
export const MillenniumRibbon = ({ locale, themeSlug, logo, texts }: SkinSlotProps) => {
  const copy = millenniumCopy(locale, texts)
  return (
    <aside
      aria-label={copy.title}
      className="border-b border-[#f59e0b]/60 bg-[#7f1d1d] text-[#f4ebd9] print:hidden"
    >
      {/* One line on phones: the title truncates and the link keeps only its arrow. */}
      <div className="mx-auto flex max-w-7xl flex-nowrap items-center justify-between gap-2 px-4 py-1 sm:gap-4 sm:py-2 md:px-6">
        <p className="flex min-w-0 items-center gap-2 font-serif text-sm sm:gap-3 md:text-base">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo || EXAMPLE_LOGO}
            alt=""
            width={32}
            height={32}
            className="size-6 shrink-0 object-contain sm:size-8"
          />
          <span className="min-w-0 truncate">
            <span className="font-semibold">{copy.title}</span>
            <span className="hidden sm:inline">
              <span aria-hidden="true"> · </span>
              <span className="whitespace-nowrap tabular-nums">{copy.dates}</span>
            </span>
          </span>
        </p>
        <Link
          href={`/thematique/${encodeURIComponent(themeSlug)}`}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 text-sm font-medium underline decoration-[#f59e0b] underline-offset-4 hover:decoration-2 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4ebd9]"
        >
          <span className="sr-only sm:not-sr-only">{copy.cta}</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  )
}
