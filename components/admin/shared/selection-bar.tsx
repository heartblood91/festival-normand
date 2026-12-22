import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"

type SelectionBarProps = {
  count: number
  onClear: () => void
  children: ReactNode
}

/** Actions on the ticked rows. Sticky, not fixed: it never covers the end of the list. */
export const SelectionBar = ({ count, onClear, children }: SelectionBarProps) => {
  if (!count) return null
  return (
    <section
      aria-label="Actions sur la sélection"
      className="bg-background sticky bottom-4 z-20 mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-white/25 px-4 py-3"
    >
      <p className="text-foreground text-sm font-medium" role="status">
        {count} sélectionné{count > 1 ? "s" : ""}
      </p>
      <div className="flex flex-wrap items-center gap-2 md:ml-auto">
        {children}
        <Button type="button" variant="ghost" onClick={onClear}>
          Annuler la sélection
        </Button>
      </div>
    </section>
  )
}
