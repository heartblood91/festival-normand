import type { QualitySeverityValue } from "@/lib/quality/types"
import { SEVERITY_CLASSES, SEVERITY_LABELS } from "@/lib/quality/fields"
import { cn } from "@/lib/utils"

export const SeverityBadge = ({ severity }: { severity: QualitySeverityValue }) => (
  <span
    className={cn(
      "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-medium",
      SEVERITY_CLASSES[severity]
    )}
  >
    {SEVERITY_LABELS[severity]}
  </span>
)
