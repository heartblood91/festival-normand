import { getLocale, getTranslations } from "next-intl/server"
import { ArrowRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { toLocale } from "@/lib/i18n/config"
import { BUTTON_PRIMARY, BUTTON_SECONDARY, HEADING_3 } from "@/lib/ui/classes"
import { editionKicker, getEditionMode } from "@/lib/festival/edition"
import { getCurrentEdition } from "@/lib/queries/edition"
import type { PageHeading } from "@/lib/utils/markdown-headings"

export type TocEntry = Pick<PageHeading, "id" | "text" | "level"> & { lang?: string }

/** A table of contents only helps once the page has a few sections. */
export const TOC_MIN_ENTRIES = 3

type TocGroup = { entry: TocEntry; children: TocEntry[] }

// h3 entries nest under the h2 before them, as in the page outline.
const groupEntries = (entries: readonly TocEntry[]) =>
  entries.reduce<TocGroup[]>((groups, entry) => {
    const parent = groups.at(-1)
    if (entry.level === 3 && parent) parent.children.push(entry)
    else groups.push({ entry, children: [] })
    return groups
  }, [])

const TOC_LINK =
  "text-ed-bone hover:text-primary focus-visible:text-primary flex min-h-11 items-center py-1.5 font-sans transition-colors lg:min-h-9"

const PageToc = async ({ entries }: { entries: readonly TocEntry[] }) => {
  const t = await getTranslations("pageAside")
  return (
    <nav aria-labelledby="page-toc-title" data-testid="page-toc">
      <p
        id="page-toc-title"
        className="text-primary text-ev-label font-sans font-semibold tracking-[0.12em] uppercase"
      >
        {t("onThisPage")}
      </p>
      <ol className="mt-2">
        {groupEntries(entries).map(({ entry, children }) => (
          <li key={entry.id}>
            <a href={`#${entry.id}`} lang={entry.lang} className={cn(TOC_LINK, "text-ev-body")}>
              {entry.text}
            </a>
            {children.length > 0 ? (
              <ol className="border-primary/20 ml-1 border-l pl-4">
                {children.map((child) => (
                  <li key={child.id}>
                    <a
                      href={`#${child.id}`}
                      lang={child.lang}
                      className={cn(TOC_LINK, "text-ev-meta")}
                    >
                      {child.text}
                    </a>
                  </li>
                ))}
              </ol>
            ) : null}
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** The edition's programme, how to take part and whom to ask: what a reader of the page does next. */
const PageActions = async ({ hideRegister = false }: { hideRegister?: boolean }) => {
  const t = await getTranslations()
  const locale = toLocale(await getLocale())
  const edition = await getCurrentEdition()
  return (
    <div data-testid="page-actions">
      <p className="text-primary text-ev-label font-sans font-semibold tracking-[0.12em] uppercase">
        {editionKicker(edition, getEditionMode(edition), locale)}
      </p>
      <p className={cn(HEADING_3, "mt-2")}>{t("news.asideProgramme", { year: edition.year })}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/evenements" className={BUTTON_PRIMARY}>
          {t("news.asideProgrammeLink")}
        </Link>
        {hideRegister ? null : (
          <Link href="/inscription" className={BUTTON_SECONDARY}>
            {t("nav.register")}
          </Link>
        )}
      </div>
      <p className="text-ed-bone text-ev-meta mt-6">{t("footer.contactQuestion")}</p>
      <Link
        href="/contact"
        className="text-primary hover:text-ed-amber-soft text-ev-meta inline-flex min-h-11 items-center gap-1.5 font-sans font-medium"
      >
        {t("footer.contactCta")}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  )
}

export { PageActions, PageToc }
