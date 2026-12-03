import { cn } from "@/lib/utils"
import { CONTAINER } from "@/lib/ui/classes"

type ListingSkeletonProps = {
  items: number
  /** "cards" for the programme grid, "rows" for the news list. */
  variant?: "cards" | "rows"
  /** Grid columns, cards only. */
  columns?: string
}

// Same compact header and layout as the listing it stands for, so the page does not
// jump when the content replaces it.
export const ListingSkeleton = ({ items, variant = "cards", columns }: ListingSkeletonProps) => (
  <div aria-busy="true" className="animate-pulse motion-reduce:animate-none">
    <div className={cn(CONTAINER, "pt-6 pb-8 md:pt-8 md:pb-10")}>
      <div className="bg-foreground/10 h-[clamp(2rem,1.2rem+3.4vw,4rem)] w-2/3 max-w-xl" />
    </div>
    {variant === "rows" ? (
      <ul className={cn(CONTAINER, "pb-16")}>
        {Array.from({ length: items }).map((_, i) => (
          <li
            key={i}
            className="border-primary/15 grid gap-4 border-b py-6 first:border-t md:grid-cols-[16rem_1fr] md:gap-8"
          >
            <div className="bg-foreground/5 aspect-[16/10]" />
            <div className="space-y-3">
              <div className="bg-foreground/10 h-4 w-32" />
              <div className="bg-foreground/10 h-6 w-5/6" />
              <div className="bg-foreground/5 h-4 w-2/3" />
            </div>
          </li>
        ))}
      </ul>
    ) : (
      <div className={cn(CONTAINER, "grid gap-x-6 gap-y-10 pb-16", columns)}>
        {Array.from({ length: items }).map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="bg-foreground/5 aspect-[16/10]" />
            <div className="bg-foreground/10 h-6 w-5/6" />
            <div className="bg-foreground/5 h-4 w-2/3" />
          </div>
        ))}
      </div>
    )}
  </div>
)
