import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"

type QualityViewTabsProps = {
  current: "signalements" | "tourinsoft" | "propositions"
  openIssues: number
  pendingChanges: number
  openProposals: number
}

/** Switches /admin/qualite between issues, pending Tourinsoft changes and assistant proposals. */
export const QualityViewTabs = ({
  current,
  openIssues,
  pendingChanges,
  openProposals,
}: QualityViewTabsProps) => {
  const tabs = [
    { id: "signalements", href: "/admin/qualite", label: "Signalements", count: openIssues },
    {
      id: "tourinsoft",
      href: "/admin/qualite?vue=tourinsoft",
      label: "Modifications Tourinsoft",
      count: pendingChanges,
    },
    {
      id: "propositions",
      href: "/admin/qualite?vue=propositions",
      label: "Propositions de l'assistant",
      count: openProposals,
    },
  ] as const
  return (
    <nav aria-label="Vue" className="border-b border-white/10">
      <ul className="-mb-px flex flex-wrap gap-1">
        {tabs.map((tab) => {
          const active = tab.id === current
          return (
            <li key={tab.id}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:outline-none",
                  active
                    ? "text-foreground border-amber-500"
                    : "text-muted-foreground hover:text-foreground border-transparent"
                )}
              >
                {tab.label}
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs">{tab.count}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
