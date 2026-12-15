import { ArrowRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { millenniumCopy } from "@/components/skins/millennium/copy"
import type { SkinSlotProps } from "@/components/skins/types"

const EXAMPLE_LOGO = "/themes/millennium-emblem.svg"

/** Heraldic red band above the header; scrolls away with the page. */
export const MillenniumRibbon = ({ locale, themeSlug, logo, texts, hasEvents }: SkinSlotProps) => {
  const copy = millenniumCopy(locale, texts, hasEvents)
  return (
    <aside
      aria-label={copy.title}
      className="border-b border-[#f59e0b]/60 bg-[#7f1d1d] text-[#f4ebd9] print:hidden"
    >
      {/* Below md the ribbon is a single link named after the celebration. */}
      <div className="mx-auto flex max-w-7xl flex-nowrap items-center justify-between gap-4 px-4 md:px-6">
        <p className="hidden min-w-0 items-center gap-3 font-serif text-base md:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logo || EXAMPLE_LOGO}
            alt=""
            width={32}
            height={32}
            className="size-8 shrink-0 object-contain"
          />
          <span className="min-w-0 truncate">
            <span className="font-semibold">{copy.title}</span>
            <span aria-hidden="true"> · </span>
            <span className="whitespace-nowrap tabular-nums">{copy.dates}</span>
          </span>
        </p>
        <Link
          href={`/thematique/${encodeURIComponent(themeSlug)}`}
          className="inline-flex min-h-11 min-w-0 items-center gap-2 text-sm font-medium underline decoration-[#f59e0b] underline-offset-4 hover:decoration-2 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4ebd9]"
        >
          <span className="truncate md:hidden">{copy.title}</span>
          <span className="hidden md:inline">{copy.cta}</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </aside>
  )
}
