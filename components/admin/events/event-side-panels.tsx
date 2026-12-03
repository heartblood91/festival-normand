"use client"

import { useEffect, useId, useState } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

export type EventSection = { id: string; label: string }

type EventSidePanelsProps = {
  sections: EventSection[]
  /** Open quality issues, pending Tourinsoft changes and open assistant proposals. */
  points: number
  className?: string
  children?: React.ReactNode
}

// Links to one of the panels (from "À traiter" or the quality page) open them on small screens.
const PANEL_ANCHORS = ["#qualite", "#propositions", "#modifications-tourinsoft"]

const LINK_CLASS =
  "inline-flex min-h-11 items-center rounded-full border border-white/10 px-3 text-sm whitespace-nowrap text-white/80 hover:text-white focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none xl:w-full xl:rounded-md xl:border-0 xl:px-2 xl:hover:bg-white/5"

/** Section summary and quality panels: a right column on wide screens, collapsed on mobile. */
export const EventSidePanels = ({
  sections,
  points,
  className,
  children,
}: EventSidePanelsProps) => {
  const panelsId = useId()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const hash = window.location.hash
    if (!PANEL_ANCHORS.includes(hash)) return
    setOpen(true)
    requestAnimationFrame(() => document.querySelector(hash)?.scrollIntoView())
  }, [])

  return (
    <div
      className={cn(
        "min-w-0 space-y-4 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto xl:overscroll-contain",
        className
      )}
    >
      <nav aria-label="Sections de la fiche">
        <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 xl:mx-0 xl:flex-col xl:gap-0 xl:overflow-visible xl:px-0">
          {sections.map((section) => (
            <li key={section.id} className="shrink-0">
              <a href={`#${section.id}`} className={LINK_CLASS}>
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {children ? (
        <div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelsId}
            onClick={() => setOpen((value) => !value)}
            className={cn(
              "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-4 text-left text-sm font-medium focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none xl:hidden",
              points
                ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                : "text-muted-foreground border-white/10 bg-white/5"
            )}
          >
            {points
              ? `${points} point${points > 1 ? "s" : ""} à vérifier`
              : "Qualité de la fiche : rien à signaler"}
            <ChevronDown
              className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")}
              aria-hidden="true"
            />
          </button>
          <div id={panelsId} className={cn("space-y-4 xl:mt-0 xl:block", open ? "mt-4" : "hidden")}>
            {children}
          </div>
        </div>
      ) : null}
    </div>
  )
}
