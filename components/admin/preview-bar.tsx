"use client"

import { useSearchParams } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Link } from "@/lib/i18n/routing"

type PreviewBarProps = {
  backUrl: string
}

export const PreviewBar = ({ backUrl }: PreviewBarProps) => {
  const searchParams = useSearchParams()
  const isInDrawer = searchParams.get("drawer") === "true"

  if (isInDrawer) {
    return null
  }

  return (
    <aside
      aria-label="Aperçu"
      className="fixed top-0 right-0 left-0 z-50 flex items-center justify-between gap-4 bg-amber-500 px-4 py-2 text-slate-950 md:px-6"
    >
      <p className="font-medium">
        Aperçu
        <span className="hidden md:inline"> : la page telle que les visiteurs la verront</span>
      </p>
      <Link
        href={backUrl}
        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-slate-950/30 px-3 text-sm font-medium hover:bg-slate-950/10 focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Retour à l&apos;édition
      </Link>
    </aside>
  )
}
