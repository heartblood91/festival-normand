"use client"

import { useId, useState } from "react"
import { Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type BulkPricingType = "FREE" | "PAID"

type BulkPricingProps = {
  count: number
  disabled: boolean
  onApply: (pricingType: BulkPricingType) => void
  className?: string
}

/** "Définir le tarif" for a selection of events: no AI, one click. */
export const BulkPricing = ({ count, disabled, onApply, className }: BulkPricingProps) => {
  const id = useId()
  const [pricingType, setPricingType] = useState<BulkPricingType>("FREE")
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <label htmlFor={id} className="sr-only">
        Tarif à définir
      </label>
      <select
        id={id}
        value={pricingType}
        onChange={(e) => setPricingType(e.target.value as BulkPricingType)}
        disabled={disabled}
        className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/20 focus:outline-none disabled:opacity-50"
      >
        <option value="FREE" className="bg-background">
          Gratuit
        </option>
        <option value="PAID" className="bg-background">
          Payant
        </option>
      </select>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="min-h-11"
        disabled={disabled || count === 0}
        onClick={() => onApply(pricingType)}
      >
        <Tag className="mr-2 size-4" aria-hidden="true" />
        Définir le tarif
        {count ? ` (${count})` : ""}
      </Button>
    </div>
  )
}
