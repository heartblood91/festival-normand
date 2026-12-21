"use client"

import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import {
  AdminSidebar,
  type AdminCounts,
  type AdminUser,
} from "@/components/admin/layout/admin-sidebar"
import { AdminSidebarMobile } from "@/components/admin/layout/admin-sidebar-mobile"

type AdminShellProps = {
  user: AdminUser
  counts: AdminCounts
  children: React.ReactNode
}

const AUTH_PATHS = ["login", "setup-account", "forgot-password", "reset-password", "verify-2fa"]

const AdminShell = ({ user, counts, children }: AdminShellProps) => {
  const pathname = usePathname()
  const t = useTranslations("admin")
  const tA11y = useTranslations("a11y")

  if (pathname.includes("/admin/preview/")) {
    return <div className="bg-background flex min-h-dvh flex-col">{children}</div>
  }

  // A signed-in editor can still open a password or invitation link: no menu around it.
  if (AUTH_PATHS.some((path) => pathname.endsWith(`/admin/${path}`))) {
    return (
      <main data-admin className="bg-background flex min-h-dvh flex-col">
        {children}
      </main>
    )
  }

  return (
    <div data-admin className="bg-background flex h-dvh w-full">
      <a
        href="#main-content"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:inline-flex focus:min-h-11 focus:items-center focus:px-4 focus:font-sans focus:text-base focus:font-semibold"
      >
        {tA11y("skipToContent")}
      </a>

      {/* Desktop Sidebar */}
      <div className="hidden lg:flex">
        <AdminSidebar user={user} counts={counts} pathname={pathname} />
      </div>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="bg-ed-bg-deep flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-4 lg:hidden">
          <AdminSidebarMobile user={user} counts={counts} pathname={pathname} />
          <span className="font-display text-foreground text-base font-semibold">{t("title")}</span>
        </header>

        {/* Content Area: one width and one left edge for every page. */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 overflow-y-auto p-4 focus:outline-none md:p-8"
        >
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  )
}

export { AdminShell }
