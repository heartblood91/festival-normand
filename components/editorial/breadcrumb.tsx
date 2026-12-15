import { Fragment } from "react"
import { useTranslations } from "next-intl"
import { ChevronRight } from "lucide-react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"

/** `lang` marks a label shown in another language than the page (untranslated title). */
type BreadcrumbItem = { href?: string; label: string; lang?: string }

type BreadcrumbProps = {
  /** Trail after « Accueil »; the last item is the current page. */
  items: BreadcrumbItem[]
  className?: string
}

// 44px tall on touch and small screens, compact with a mouse on wider ones.
const LINK_CLASS =
  "hover:text-primary inline-flex min-h-11 items-center underline-offset-4 hover:underline md:pointer-fine:min-h-0"

const Breadcrumb = ({ items, className }: BreadcrumbProps) => {
  const t = useTranslations()
  const trail: BreadcrumbItem[] = [{ href: "/", label: t("events.breadcrumbHome") }, ...items]
  return (
    <nav
      aria-label={t("a11y.breadcrumb")}
      className={cn("mx-auto max-w-7xl px-4 pt-5 font-sans md:px-6 md:pt-6", className)}
    >
      <ol data-inline-links className="text-ed-mute text-ev-label flex min-w-0 items-center gap-2">
        {trail.map((item, index) => {
          const current = index === trail.length - 1
          return (
            <Fragment key={`${item.label}-${index}`}>
              {index > 0 ? (
                <li aria-hidden="true" className="shrink-0">
                  <ChevronRight className="size-3.5" />
                </li>
              ) : null}
              {current ? (
                <li className="min-w-0">
                  <span
                    aria-current="page"
                    lang={item.lang}
                    className="text-ed-bone block truncate"
                  >
                    {item.label}
                  </span>
                </li>
              ) : (
                <li className="shrink-0">
                  {item.href ? (
                    <Link href={item.href} className={LINK_CLASS}>
                      {item.label}
                    </Link>
                  ) : (
                    item.label
                  )}
                </li>
              )}
            </Fragment>
          )
        })}
      </ol>
    </nav>
  )
}

export { Breadcrumb }
