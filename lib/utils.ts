import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Custom font sizes from app/globals.css, so they are not mistaken for colours.
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ["ev-label", "ev-meta", "ev-button", "ev-data", "ev-body"] } },
})

export const cn = (...inputs: ClassValue[]) => {
  return twMerge(clsx(inputs))
}

export const removeAccents = (str: string): string =>
  str.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
