import { CheckCircle2, CircleDashed, Loader2 } from "lucide-react"

export const CheckLoading = ({ label }: { label: string }) => (
  <p
    role="status"
    className="text-muted-foreground flex items-center justify-center gap-2 py-6 text-sm"
  >
    <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />
    {label}
  </p>
)

export const CheckClear = ({ label }: { label: string }) => (
  <p className="text-foreground flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm">
    <CheckCircle2 className="size-5 shrink-0 text-emerald-400" aria-hidden="true" />
    {label}
  </p>
)

/** The AI is off or failed: nothing was checked, so nothing may be reported as fine. */
export const CheckSkipped = ({ label }: { label: string }) => (
  <p className="text-foreground flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 p-4 text-sm">
    <CircleDashed className="text-ed-mute size-5 shrink-0" aria-hidden="true" />
    {label}
  </p>
)
