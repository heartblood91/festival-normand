import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { HEADING_2 } from "@/lib/ui/classes"

type EventSectionProps = {
  id: string
  title: ReactNode
  /** Regions are for blocks a visitor jumps to; the others stay plain sections. */
  landmark?: boolean
  className?: string
  children: ReactNode
}

export const EventSection = ({
  id,
  title,
  landmark = true,
  className,
  children,
}: EventSectionProps) => (
  <section
    aria-labelledby={landmark ? id : undefined}
    className={cn("mx-auto mt-16 max-w-7xl px-4 md:mt-20 md:px-6", className)}
  >
    <div className="border-primary/15 border-t pt-10 md:pt-12">
      <h2 id={id} className={HEADING_2}>
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </div>
  </section>
)
