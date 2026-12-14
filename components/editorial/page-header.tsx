import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { CONTAINER } from "@/lib/ui/classes"
import { Marker } from "@/components/editorial/primitives"

type PageHeaderProps = {
  title: ReactNode
  /** "fr" when an English page shows an untranslated French title. */
  titleLang?: string
  /** Short label above the title, only where the title alone is ambiguous (theme page). */
  kicker?: ReactNode
  lede?: ReactNode
  meta?: ReactNode
  children?: ReactNode
  className?: string
}

const PageHeader = ({
  title,
  titleLang,
  kicker,
  lede,
  meta,
  children,
  className,
}: PageHeaderProps) => (
  <header className={cn(CONTAINER, "pt-6 pb-8 md:pt-8 md:pb-10", className)}>
    {kicker ? <Marker className="mb-3">{kicker}</Marker> : null}
    <h1
      lang={titleLang}
      className="text-foreground font-display max-w-4xl text-[clamp(2rem,1.2rem+3.4vw,4rem)] leading-[1.05] font-normal tracking-[-0.02em] text-balance italic"
    >
      {title}
    </h1>
    {meta ? <p className="text-ed-bone text-ev-meta mt-3">{meta}</p> : null}
    {lede ? (
      <div className="text-ed-bone text-ev-body mt-4 max-w-[65ch] text-pretty md:text-lg/[1.7]">
        {lede}
      </div>
    ) : null}
    {children ? <div className="mt-6">{children}</div> : null}
  </header>
)

export { PageHeader }
