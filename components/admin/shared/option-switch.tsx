"use client"

import { useId } from "react"

type OptionSwitchProps = {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** A form option with its explanation: the whole row toggles the switch. */
export const OptionSwitch = ({ label, description, checked, onChange }: OptionSwitchProps) => {
  const id = useId()

  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-white/10 p-3 transition-colors hover:bg-white/5 has-focus-visible:border-amber-500/60">
      <span>
        <span id={`${id}-label`} className="text-foreground block font-medium">
          {label}
        </span>
        <span id={`${id}-description`} className="text-muted-foreground block text-sm">
          {description}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-description`}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f172a] focus-visible:outline-none ${
          checked ? "bg-amber-500" : "bg-white/30"
        }`}
      >
        <span
          className={`pointer-events-none block size-5 rounded-full bg-white transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </label>
  )
}
