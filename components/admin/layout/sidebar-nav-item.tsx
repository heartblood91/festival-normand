"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { LucideIcon } from "lucide-react"

type SidebarNavItemProps = {
  href: string
  icon: LucideIcon
  label: string
  active: boolean
  /** Items waiting for a decision; nothing is shown at zero. */
  count?: number
  /** A sub-page of the item above it, drawn indented. */
  nested?: boolean
  onNavigate?: () => void
}

const SidebarNavItem = ({
  href,
  icon: Icon,
  label,
  active,
  count = 0,
  nested = false,
  onNavigate,
}: SidebarNavItemProps) => {
  const t = useTranslations("admin.sidebar")
  const ref = useRef<HTMLAnchorElement>(null)

  // The active page stays visible in a scrolled menu (audit P2). Scrolling the menu itself,
  // not scrollIntoView, which moves the browser's Tab starting point past the skip link.
  useEffect(() => {
    const item = ref.current
    const menu = item?.closest("nav")
    if (!active || !item || !menu) return
    const top = item.getBoundingClientRect().top - menu.getBoundingClientRect().top + menu.scrollTop
    const bottom = top + item.offsetHeight
    if (top < menu.scrollTop) menu.scrollTop = top
    else if (bottom > menu.scrollTop + menu.clientHeight) {
      menu.scrollTop = bottom - menu.clientHeight
    }
  }, [active])

  return (
    <Link
      ref={ref}
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "grid min-h-11 grid-cols-[1.75rem_1fr_auto] items-center gap-1.5 border-l-2 py-2 pr-3 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none focus-visible:ring-inset",
        nested ? "pl-7" : "pl-3.5",
        active
          ? "text-foreground border-l-amber-500 bg-amber-500/[0.08] font-medium"
          : "text-muted-foreground hover:text-foreground border-l-transparent hover:bg-white/[0.04]"
      )}
    >
      <Icon
        className={cn("size-4", active ? "text-amber-500" : "text-ed-mute")}
        aria-hidden="true"
      />
      <span className="truncate">{label}</span>
      {count > 0 ? (
        <>
          <span
            aria-hidden="true"
            className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 font-mono text-xs font-medium text-black"
          >
            {count}
          </span>
          <span className="sr-only">{t("pending", { count })}</span>
        </>
      ) : null}
    </Link>
  )
}

export { SidebarNavItem }
