import { Star } from "lucide-react"
import { cn } from "@/lib/utils"

type RatingStarsProps = {
  /** Already rounded to the nearest half when it is an average. */
  value: number
  label: string
  className?: string
}

const STAR = "size-4"

/** Five stars read out as a single "4 out of 5" image; a .5 value shows a half star. */
export const RatingStars = ({ value, label, className }: RatingStarsProps) => (
  <span role="img" aria-label={label} className={cn("inline-flex gap-0.5", className)}>
    {[1, 2, 3, 4, 5].map((star) => {
      const fill = value >= star ? 1 : value >= star - 0.5 ? 0.5 : 0
      return (
        <span key={star} className="relative inline-flex" data-fill={fill}>
          <Star aria-hidden="true" className={cn(STAR, "text-primary/40")} />
          {fill > 0 ? (
            <span
              className="absolute inset-y-0 left-0 overflow-hidden"
              style={{ width: `${fill * 100}%` }}
            >
              <Star aria-hidden="true" className={cn(STAR, "fill-primary text-primary")} />
            </span>
          ) : null}
        </span>
      )
    })}
  </span>
)
