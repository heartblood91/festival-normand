"use client"

import { useEffect, useId, useState } from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import {
  ArchiveRestore,
  ArrowLeft,
  Calendar,
  CalendarCog,
  ChartColumn,
  ChevronDown,
  ClipboardList,
  Coins,
  FileText,
  Handshake,
  Images,
  ListChecks,
  ListTodo,
  LogOut,
  MessageSquareQuote,
  Newspaper,
  Tags,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react"
import { signOut } from "@/lib/auth-client"
import { cn } from "@/lib/utils"
import { ContrastToggle } from "@/components/layout/contrast-toggle"
import { LocaleSwitcher } from "@/components/layout/locale-switcher"
import { SidebarNavItem } from "@/components/admin/layout/sidebar-nav-item"

export type AdminUser = {
  name: string
  email: string
  role: string
}

/** Items waiting for a person, shown as badges. */
export type AdminCounts = { todo: number; reviews: number }

type AdminSidebarProps = {
  user: AdminUser
  counts: AdminCounts
  pathname: string
  /** Closes the mobile drawer after a link is followed. */
  onNavigate?: () => void
  /** Extra control in the header, e.g. the drawer's close button. */
  headerAction?: React.ReactNode
  className?: string
}

type NavItem = {
  /** Path under /{locale}/admin, "" for the home page. */
  path: string
  labelKey: string
  icon: LucideIcon
  /** Other paths that belong to this item (merged or renamed pages). */
  also?: string[]
  count?: keyof AdminCounts
  nested?: boolean
}

type NavGroup = { key: string; labelKey?: string; items: NavItem[] }

const NAV_GROUPS: NavGroup[] = [
  { key: "todo", items: [{ path: "", labelKey: "todo", icon: ListTodo, count: "todo" }] },
  {
    key: "content",
    labelKey: "groupContent",
    items: [
      { path: "/events", labelKey: "events", icon: Calendar },
      { path: "/qualite", labelKey: "quality", icon: ListChecks, nested: true },
      { path: "/news", labelKey: "news", icon: Newspaper },
      { path: "/pages", labelKey: "pages", icon: FileText },
      { path: "/partners", labelKey: "partners", icon: Handshake },
      { path: "/themes", labelKey: "themes", icon: Tags },
    ],
  },
  {
    key: "public",
    labelKey: "groupPublic",
    items: [
      { path: "/reviews", labelKey: "reviews", icon: MessageSquareQuote, count: "reviews" },
      { path: "/surveys", labelKey: "surveys", icon: ClipboardList },
      { path: "/gallery", labelKey: "gallery", icon: Images },
    ],
  },
  {
    key: "steering",
    labelKey: "groupSteering",
    items: [
      { path: "/stats", labelKey: "stats", icon: ChartColumn },
      { path: "/ia", labelKey: "aiUsage", icon: Coins },
      {
        path: "/festival",
        labelKey: "festival",
        icon: CalendarCog,
        also: ["/edition", "/inscription", "/reglages"],
      },
    ],
  },
]

/** Shown to admins only, folded by default. */
const ADMIN_GROUP: NavGroup = {
  key: "admin",
  labelKey: "groupAdmin",
  items: [
    { path: "/users", labelKey: "users", icon: Users },
    { path: "/recovery", labelKey: "recovery", icon: ArchiveRestore },
  ],
}

const ADMIN_GROUP_KEY = "pel-admin-group-open"

const readStoredOpen = () => {
  try {
    return window.localStorage.getItem(ADMIN_GROUP_KEY) === "true"
  } catch {
    return false
  }
}

const storeOpen = (open: boolean) => {
  try {
    window.localStorage.setItem(ADMIN_GROUP_KEY, String(open))
  } catch {
    // Private mode or blocked storage: the group just opens closed next time.
  }
}

const isActivePath = (pathname: string, base: string, item: NavItem) => {
  if (item.path === "") return pathname === base
  return [item.path, ...(item.also ?? [])].some(
    (path) => pathname === base + path || pathname.startsWith(`${base}${path}/`)
  )
}

const LINK_ROW =
  "flex min-h-11 w-full items-center gap-3 px-3 text-sm text-ed-bone transition-colors hover:bg-white/[0.04] hover:text-foreground focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none focus-visible:ring-inset"

const GroupLabel = ({ children, id }: { children: React.ReactNode; id?: string }) => (
  <span
    id={id}
    className="text-ed-mute block px-5 pt-4 pb-1.5 font-mono text-xs tracking-[0.16em] uppercase"
  >
    {children}
  </span>
)

/** The account card: who is signed in, and a menu with the personal tools. */
const UserCard = ({ user, onNavigate }: { user: AdminUser; onNavigate?: () => void }) => {
  const locale = useLocale()
  const t = useTranslations("admin")
  const menuId = useId()
  const [open, setOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const handleSignOut = async () => {
    setLeaving(true)
    try {
      await signOut()
    } catch {
      // signOut may throw on network issues — redirect anyway
    }
    window.location.href = `/${locale}/admin/login`
  }

  return (
    <div className="shrink-0 border-t border-white/10">
      {open ? (
        <div id={menuId} className="border-b border-white/10 py-1">
          <Link href={`/${locale}/admin/settings`} onClick={onNavigate} className={LINK_ROW}>
            <UserRound className="text-ed-mute size-4" aria-hidden="true" />
            {t("sidebar.account")}
          </Link>
          <div className="flex items-center gap-4 px-3">
            <LocaleSwitcher />
            <ContrastToggle />
          </div>
          <Link href={`/${locale}`} onClick={onNavigate} className={LINK_ROW}>
            <ArrowLeft className="text-ed-mute size-4" aria-hidden="true" />
            {t("backToSite")}
          </Link>
          <button type="button" onClick={handleSignOut} disabled={leaving} className={LINK_ROW}>
            <LogOut className="text-ed-mute size-4" aria-hidden="true" />
            {t("common.logout")}
          </button>
        </div>
      ) : null}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-white/[0.04] focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none focus-visible:ring-inset"
      >
        <span className="min-w-0 flex-1">
          <span className="text-ed-mute block font-mono text-xs tracking-[0.16em] uppercase">
            {t("sidebar.connectedAs")}
          </span>
          <span className="font-display text-foreground mt-0.5 block truncate text-sm font-semibold">
            {user.name || user.email}
          </span>
          <span className="text-ed-mute block truncate text-xs">
            {user.role === "ADMIN" ? t("common.admin") : t("common.editor")}
          </span>
        </span>
        <ChevronDown
          className={cn("text-ed-mute size-4 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
        <span className="sr-only">{t("sidebar.userMenu")}</span>
      </button>
    </div>
  )
}

/**
 * The admin menu: a masthead, groups ordered by daily use, badges where a person is
 * awaited, and the account tools folded into the user card (audit P2, Syndic layout).
 */
const AdminSidebar = ({
  user,
  counts,
  pathname,
  onNavigate,
  headerAction,
  className,
}: AdminSidebarProps) => {
  const locale = useLocale()
  const t = useTranslations("admin")
  const tA11y = useTranslations("a11y")
  const base = `/${locale}/admin`
  const isAdmin = user.role === "ADMIN"
  const inAdminGroup = ADMIN_GROUP.items.some((item) => isActivePath(pathname, base, item))
  const [adminOpen, setAdminOpen] = useState(inAdminGroup)
  const adminListId = useId()

  // The remembered state is read after hydration; an active page keeps its group open.
  useEffect(() => {
    if (!inAdminGroup && readStoredOpen()) setAdminOpen(true)
  }, [inAdminGroup])

  const toggleAdmin = () => {
    const next = !adminOpen
    setAdminOpen(next)
    storeOpen(next)
  }

  const renderItems = (items: NavItem[]) =>
    items.map((item) => (
      <li key={item.path}>
        <SidebarNavItem
          href={base + item.path}
          icon={item.icon}
          label={t(`sidebar.${item.labelKey}`)}
          active={isActivePath(pathname, base, item)}
          count={item.count ? counts[item.count] : 0}
          nested={item.nested}
          onNavigate={onNavigate}
        />
      </li>
    ))

  return (
    <aside
      className={cn(
        "bg-ed-bg-deep flex h-full w-64 flex-col border-r border-white/10",
        className
      )}
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-5 pt-5 pb-4">
        <div>
          <span className="text-ed-mute block font-mono text-xs tracking-[0.16em] uppercase">
            {t("sidebar.masthead")}
          </span>
          <span className="font-display text-foreground mt-1 block text-xl leading-tight font-semibold">
            {t("title")}
          </span>
        </div>
        {headerAction}
      </div>

      <nav className="flex-1 overflow-y-auto pb-4" aria-label={tA11y("mainNav")}>
        {NAV_GROUPS.map((group) => {
          const labelId = `admin-nav-${group.key}`
          return (
            <div key={group.key} className={group.labelKey ? undefined : "pt-3"}>
              {group.labelKey ? (
                <GroupLabel id={labelId}>{t(`sidebar.${group.labelKey}`)}</GroupLabel>
              ) : null}
              <ul aria-labelledby={group.labelKey ? labelId : undefined}>
                {renderItems(group.items)}
              </ul>
            </div>
          )
        })}

        {isAdmin ? (
          <div className="mt-2 border-t border-white/10">
            <button
              type="button"
              aria-expanded={adminOpen}
              aria-controls={adminListId}
              onClick={toggleAdmin}
              className="text-ed-mute hover:text-foreground flex min-h-11 w-full items-center justify-between px-5 pt-2 font-mono text-xs tracking-[0.16em] uppercase focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none focus-visible:ring-inset"
            >
              {t("sidebar.groupAdmin")}
              <ChevronDown
                className={cn("size-4 transition-transform", adminOpen && "rotate-180")}
                aria-hidden="true"
              />
            </button>
            <ul id={adminListId} hidden={!adminOpen} aria-label={t("sidebar.groupAdmin")}>
              {renderItems(ADMIN_GROUP.items)}
            </ul>
          </div>
        ) : null}
      </nav>

      <UserCard user={user} onNavigate={onNavigate} />
    </aside>
  )
}

export { AdminSidebar }
