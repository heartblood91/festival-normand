"use client"

import { Printer } from "lucide-react"

export const PrintButton = ({ label }: { label: string }) => (
  <button
    type="button"
    onClick={() => window.print()}
    className="inline-flex min-h-11 cursor-pointer items-center gap-2 border-2 border-black px-5 py-2 font-sans text-sm font-semibold tracking-[0.12em] uppercase hover:bg-black hover:text-white"
  >
    <Printer className="size-4" aria-hidden="true" />
    {label}
  </button>
)
