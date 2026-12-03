"use client"

import "./globals.css"
import { useEffect } from "react"
import Link from "next/link"
import { fontVariables } from "@/lib/fonts"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/lib/ui/classes"

type GlobalErrorProps = {
  error: Error & { digest?: string }
  reset: () => void
}

// Last resort when a layout itself fails (database unreachable on a cache miss): it replaces
// the whole document, outside next-intl, so it speaks French with an English line.
const GlobalError = ({ error, reset }: GlobalErrorProps) => {
  useEffect(() => {
    console.error("Layout error:", error)
  }, [error])

  return (
    <html lang="fr" dir="ltr" className={fontVariables}>
      <body className="editorial bg-background text-foreground flex min-h-dvh flex-col font-sans antialiased">
        <title>Un incident technique | Pierres en Lumières</title>
        <main className="flex flex-1 items-center justify-center px-4 py-20">
          <div className="max-w-xl text-center">
            <p className="text-primary text-ev-label font-medium">Erreur</p>
            <h1 className="text-foreground font-display mt-5 text-5xl font-normal italic md:text-6xl">
              Un incident technique
            </h1>
            <p className="text-ed-bone text-ev-body mt-6">
              Le site n&apos;a pas pu s&apos;afficher. Réessayez dans un instant.
            </p>
            <p lang="en" className="text-ed-mute text-ev-meta mt-3">
              The site could not be displayed. Please try again in a moment.
            </p>
            {error.digest && (
              <p className="text-ed-mute text-ev-meta mt-4">Référence : {error.digest}</p>
            )}
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={reset}
                className={cn(BUTTON_PRIMARY, "w-full cursor-pointer sm:w-auto")}
              >
                Réessayer
              </button>
              <Link href="/fr" className={cn(BUTTON_SECONDARY, "w-full sm:w-auto")}>
                Retour à l&apos;accueil
              </Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  )
}

export default GlobalError
