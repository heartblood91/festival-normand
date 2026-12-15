"use client"

import { useEffect } from "react"
import { A11Y_PREPAINT_SCRIPT } from "@/lib/a11y/prepaint"

const IS_SERVER = typeof window === "undefined"

/**
 * Server HTML: a real inline script, run by the browser before the first paint.
 * Client: React never runs a <script> it renders itself, so the element becomes an inert
 * data block (no dev warning), and the same code runs once mounted. That second run matters
 * when React re-renders the whole document (a not-found page): it then resets the <html>
 * attributes the first run had set.
 */
export const A11yPrepaintScript = () => {
  useEffect(() => {
    const script = document.createElement("script")
    script.textContent = A11Y_PREPAINT_SCRIPT
    document.head.append(script)
    script.remove()
  }, [])

  return (
    <script
      suppressHydrationWarning
      type={IS_SERVER ? undefined : "application/json"}
      dangerouslySetInnerHTML={{ __html: A11Y_PREPAINT_SCRIPT }}
    />
  )
}
