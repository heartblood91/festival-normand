import type { ReactNode } from "react"
import { Link } from "@/lib/i18n/routing"
import { cn } from "@/lib/utils"
import { BUTTON_QUIET, CONTAINER } from "@/lib/ui/classes"

const DemoNotice = ({ children }: { children: ReactNode }) => (
  <aside aria-label="Démonstration" className="border-primary/15 bg-ed-bg-soft border-b">
    <div
      className={cn(
        CONTAINER,
        "flex flex-col gap-x-6 py-2 md:flex-row md:items-center md:justify-between"
      )}
    >
      <p className="text-ed-bone text-ev-meta">
        <strong className="text-foreground font-semibold">Démonstration :</strong> {children}
      </p>
      <Link href="/demo" className={cn(BUTTON_QUIET, "shrink-0")}>
        Toutes les nouveautés
      </Link>
    </div>
  </aside>
)

export { DemoNotice }
