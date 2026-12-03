import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type NoticeProps = {
  tone?: "info" | "error"
  role?: "status" | "alert"
  /** Optional leading icon; rendered as given, so pass it with `aria-hidden`. */
  icon?: ReactNode
  className?: string
  children: ReactNode
}

const TONE_CLASS = {
  info: "text-ed-bone border-primary py-1 pl-4",
  error: "border-red-400 bg-red-500/10 px-4 py-3 text-red-200",
} as const

// Short message without a box: a vertical rule marks it.
const Notice = ({ tone = "info", role, icon, className, children }: NoticeProps) => (
  <div
    role={role}
    className={cn(
      "text-ev-meta border-l-2 font-sans",
      TONE_CLASS[tone],
      icon ? "flex items-start gap-2" : null,
      className
    )}
  >
    {icon}
    {icon ? <div className="min-w-0">{children}</div> : children}
  </div>
)

export { Notice }
