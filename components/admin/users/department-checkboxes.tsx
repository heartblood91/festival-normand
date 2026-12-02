"use client"

import { DEPARTMENT_OPTIONS } from "@/lib/contact-schema"

type DepartmentCheckboxesProps = {
  value: string[]
  onChange: (value: string[]) => void
  disabled?: boolean
  legend?: string
}

export const departmentScopeLabel = (departments: string[]) =>
  departments.length === 0
    ? "Tous les départements"
    : DEPARTMENT_OPTIONS.filter((option) => departments.includes(option.value))
        .map((option) => option.label)
        .join(", ")

export const DepartmentCheckboxes = ({
  value,
  onChange,
  disabled,
  legend = "Départements",
}: DepartmentCheckboxesProps) => {
  const toggle = (department: string, checked: boolean) =>
    onChange(checked ? [...value, department] : value.filter((item) => item !== department))

  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-foreground text-sm font-medium">{legend}</legend>
      <p className="text-muted-foreground text-sm">
        Aucune case cochée : éditeur national, il voit et modifie tous les départements.
      </p>
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {DEPARTMENT_OPTIONS.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm hover:bg-white/5"
          >
            <input
              type="checkbox"
              name="departments"
              value={option.value}
              checked={value.includes(option.value)}
              onChange={(event) => toggle(option.value, event.target.checked)}
              className="size-4 accent-amber-500"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
