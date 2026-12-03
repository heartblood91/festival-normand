import Link from "next/link"
import { fontVariables } from "@/lib/fonts"
import { cn } from "@/lib/utils"
import { BUTTON_PRIMARY, BUTTON_SECONDARY } from "@/lib/ui/classes"

export const metadata = { title: "Page introuvable" }

// Only reached outside a locale segment: localized URLs use app/[locale]/(public)/not-found.tsx.
const NotFound = () => (
  <html lang="fr" dir="ltr" className={fontVariables}>
    <body className="editorial bg-background text-foreground flex min-h-dvh flex-col font-sans antialiased">
      <main className="flex flex-1 items-center justify-center px-4 py-20">
        <div className="max-w-xl text-center">
          <p className="text-primary text-ev-label font-medium">Erreur 404</p>
          <h1 className="text-foreground font-display mt-5 text-5xl font-normal italic md:text-6xl">
            Page introuvable
          </h1>
          <p className="text-ed-bone text-ev-body mt-6">
            La page que vous recherchez n&apos;existe pas ou a été déplacée.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/fr" className={cn(BUTTON_PRIMARY, "w-full sm:w-auto")}>
              Retour à l&apos;accueil
            </Link>
            <Link href="/fr/evenements" className={cn(BUTTON_SECONDARY, "w-full sm:w-auto")}>
              Voir les événements
            </Link>
          </div>
        </div>
      </main>
    </body>
  </html>
)

export default NotFound
