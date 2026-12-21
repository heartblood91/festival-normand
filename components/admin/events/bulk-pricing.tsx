"use client"

import { useId, useState } from "react"
import { Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ADMIN_FIELD } from "@/lib/ui/classes"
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
        className={cn(ADMIN_FIELD, "w-auto disabled:opacity-50")}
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
