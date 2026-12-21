"use client"

import { useSearchParams } from "next/navigation"
import { X } from "lucide-react"
import { useRouter } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { Button } from "@/components/ui/button"

export type FilterConfig = {
  key: string
  label: string
  options: Array<{ value: string; label: string }>
}

type AdminFiltersProps = {
  filters: FilterConfig[]
  baseUrl: string
  currentValues: Record<string, string>
}

export const AdminFilters = ({ filters, baseUrl, currentValues }: AdminFiltersProps) => {
  const router = useRouter()
  const searchParams = useSearchParams()

  const handleFilterChange = (key: string, value: string, currentValue: string) => {
    const params = new URLSearchParams(searchParams)

    if (value === currentValue) {
      params.delete(key)
    } else if (value === "") {
      params.delete(key)
    } else {
      params.set(key, value)
    }

    params.delete("page")
    params.set("page", "1")

    router.push(`${baseUrl}?${params.toString()}`)
  }

  const handleClearFilter = (key: string) => {
    const params = new URLSearchParams(searchParams)
    params.delete(key)
    params.delete("page")
    params.set("page", "1")

    router.push(`${baseUrl}?${params.toString()}`)
  }

  const handleClearAll = () => {
    const params = new URLSearchParams()
    const searchValue = searchParams.get("search") ?? undefined
    if (searchValue) params.set("search", searchValue)
    const sortValue = searchParams.get("sort") ?? undefined
    if (sortValue) params.set("sort", sortValue)

    router.push(`${baseUrl}${params.toString() ? `?${params}` : ""}`)
  }

  const hasActiveFilters = Object.entries(currentValues).some(
    ([key, v]) => key !== "sort" && v && v !== "all"
  )

  const getDisplayLabel = (filter: FilterConfig, value: string) => {
    if (!value || value === "all") return filter.label
    const option = filter.options.find((o) => o.value === value)
    if (!option) return filter.label

    if (filter.label === option.label) {
      return option.label
    }
    return `${filter.label} : ${option.label}`
  }

  return (
    <div className="mb-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((filter) => {
          const currentValue = currentValues[filter.key]
          const isActive = currentValue && currentValue !== "all" && currentValue !== ""

          return (
            <div key={filter.key} className="flex items-center gap-1">
              <Select
                value={(currentValue === "all" ? "" : currentValue) ?? ""}
                onValueChange={(value) =>
                  handleFilterChange(filter.key, value ?? "", currentValue ?? "")
                }
              >
                <SelectTrigger
                  aria-label={getDisplayLabel(filter, currentValue ?? "")}
                  className={cn(
                    "border-white/15 bg-white/5",
                    isActive && "border-amber-500 font-medium"
                  )}
                >
                  <span className="truncate">{getDisplayLabel(filter, currentValue ?? "")}</span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">
                    <span className="text-muted-foreground">{filter.label}</span>
                  </SelectItem>
                  {filter.options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isActive && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleClearFilter(filter.key)}
                  aria-label={`Retirer le filtre ${filter.label}`}
                >
                  <X className="size-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          )
        })}

        {hasActiveFilters && (
          <Button type="button" variant="outline" onClick={handleClearAll}>
            <X className="mr-2 size-4" aria-hidden="true" />
            Effacer les filtres
          </Button>
        )}
      </div>
    </div>
  )
}
