"use client"

import { useEffect } from "react"
import { RefreshCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Link } from "@/lib/i18n/routing"
import { ADMIN_H1, ADMIN_LINK_QUIET } from "@/lib/ui/classes"

type AdminErrorProps = {
  error: Error & { digest?: string }
  reset: () => void
}

// Rendered inside the admin layout: the menu stays available.
const AdminError = ({ error, reset }: AdminErrorProps) => {
  useEffect(() => {
    console.error("Admin page error:", error)
  }, [error])

  return (
    <div role="alert" className="max-w-2xl space-y-4">
      <h1 className={ADMIN_H1}>Cette page n&apos;a pas pu s&apos;afficher</h1>
      <p className="text-foreground">
        Le site public n&apos;est pas touché. Réessayez dans un instant ; si le problème revient,
        transmettez la référence ci-dessous à la personne qui gère le site.
      </p>
      {error.digest ? (
        <p className="text-muted-foreground text-sm">Référence : {error.digest}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Button type="button" onClick={reset} className="min-h-11">
          <RefreshCcw className="size-4" aria-hidden="true" />
          Réessayer
        </Button>
        <Link href="/admin" className={ADMIN_LINK_QUIET}>
          Retour à la page « À traiter »
        </Link>
      </div>
    </div>
  )
}

export default AdminError
