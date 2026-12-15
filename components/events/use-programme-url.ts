"use client"

import { useOptimistic, useTransition } from "react"
import { useSearchParams } from "next/navigation"
import { useRouter } from "@/lib/i18n/routing"
import { programmeHref } from "@/lib/festival/programme-url"

/**
 * The programme URL as the controls should show it. Back and Forward change the URL, and
 * the controls follow because they keep no copy of it. While a navigation started here
 * is under way, they already show where it goes, so a second click builds on the first.
 */
export const useProgrammeUrl = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [query, setOptimisticQuery] = useOptimistic(searchParams.toString())
  const [pending, startTransition] = useTransition()

  const navigate = (next: URLSearchParams) =>
    startTransition(() => {
      setOptimisticQuery(next.toString())
      router.push(programmeHref(next))
    })

  return { params: new URLSearchParams(query), navigate, pending }
}
