import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { HEADING_2 } from "@/lib/ui/classes"

type SectionProps = {
  id: string
  title: ReactNode
  lede?: ReactNode
  action?: ReactNode
  className?: string
  children: ReactNode
}

const Section = ({ id, title, lede, action, className, children }: SectionProps) => (
  <section
    aria-labelledby={id}
    className={cn("mx-auto mt-16 w-full max-w-7xl px-4 md:mt-20 md:px-6", className)}
  >
    <div className="border-primary/15 border-t pt-10 md:pt-12">
      <div className="md:flex md:items-end md:justify-between md:gap-8">
        <div>
          <h2 id={id} className={HEADING_2}>
            {title}
          </h2>
          {lede ? (
            <p className="text-ed-bone text-ev-body mt-3 max-w-[65ch] text-pretty">{lede}</p>
          ) : null}
        </div>
        {action ? <div className="mt-4 shrink-0 md:mt-0">{action}</div> : null}
      </div>
      <div className="mt-6">{children}</div>
    </div>
  </section>
)

export { Section }
