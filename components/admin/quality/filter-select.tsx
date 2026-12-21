"use client"

import { Label } from "@/components/ui/label"
import { ADMIN_FIELD } from "@/lib/ui/classes"
import { cn } from "@/lib/utils"

type FilterSelectProps = {
  id: string
  name: string
  label: string
  defaultValue?: string
  options: { value: string; label: string }[]
  className?: string
}

/** One filter of the quality views: it applies as soon as a value is chosen. */
export const FilterSelect = ({
  id,
  name,
  label,
  defaultValue = "",
  options,
  className,
}: FilterSelectProps) => (
  <div className={className}>
    <Label htmlFor={id} className="text-muted-foreground">
      {label}
    </Label>
    <select
      id={id}
      name={name}
      defaultValue={defaultValue}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className={cn(ADMIN_FIELD, "mt-1")}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value} className="bg-background">
          {option.label}
        </option>
      ))}
    </select>
  </div>
)

type DepartmentSelectProps = {
  id: string
  defaultValue?: string
  /** The departments this editor can see; with a single one there is nothing to choose. */
  departments: DepartmentOption[]
}

export type DepartmentOption = { code: string; name: string }

export const DepartmentSelect = ({ id, defaultValue, departments }: DepartmentSelectProps) =>
  departments.length > 1 ? (
    <FilterSelect
      id={id}
      name="departement"
      label="Département"
      defaultValue={defaultValue}
      options={[
        { value: "", label: "Tous" },
        ...departments.map((dept) => ({ value: dept.code, label: `${dept.name} (${dept.code})` })),
      ]}
    />
  ) : null
