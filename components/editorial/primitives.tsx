import type { ElementType, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { HEADING_2 } from "@/lib/ui/classes"

// Short label above a title. `as` renders it as a real heading when it titles a
// standalone block, without changing the visual style.
type MarkerProps = {
  children: ReactNode
  className?: string
  as?: ElementType
}

const Marker = ({ children, className, as: Tag = "p" }: MarkerProps) => (
  <Tag className={cn("text-primary text-ev-label font-sans font-medium", className)}>
    {children}
  </Tag>
)

// Section header: optional label, title and lede on the left, optional action on
// the right. Stacks on mobile, row from md.
type SectionHeadingProps = {
  marker?: ReactNode
  title: ReactNode
  id?: string
  lede?: ReactNode
  action?: ReactNode
  as?: "h1" | "h2"
  className?: string
}

const SectionHeading = ({
  marker,
  title,
  id,
  lede,
  action,
  as = "h2",
  className,
}: SectionHeadingProps) => {
  const Title = as
  return (
    <div
      className={cn(
        "mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8",
        className
      )}
    >
      <div className="max-w-2xl">
        {marker ? <Marker className="mb-2">{marker}</Marker> : null}
        <Title id={id} className={HEADING_2}>
          {title}
        </Title>
        {lede ? (
          <p className="text-ed-bone text-ev-body mt-3 max-w-[65ch] text-pretty">{lede}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export { Marker, SectionHeading }
