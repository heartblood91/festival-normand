"use client"

import { useFormatter, useTranslations } from "next-intl"
import { RefreshCw } from "lucide-react"
import type { SyncRunSummary } from "@/lib/tourinsoft/sync"

const STATUS_COLORS: Record<SyncRunSummary["status"], string> = {
  RUNNING: "bg-white/10 text-foreground",
  SUCCESS: "bg-emerald-400/10 text-emerald-300",
  PARTIAL: "border border-amber-500/50 text-foreground",
  FAILED: "bg-red-500/10 text-red-300",
}

export const SyncStatusCard = ({ lastRun }: { lastRun: SyncRunSummary | null }) => {
  const t = useTranslations("admin.syncStatus")
  const format = useFormatter()

  return (
    <section
      aria-labelledby="sync-status-title"
      className="rounded-xl border border-white/10 bg-white/5 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="sync-status-title"
          className="text-foreground font-display flex items-center gap-2 text-lg font-medium"
        >
          <RefreshCw className="text-ed-mute size-5" aria-hidden="true" />
          {t("title")}
        </h2>
        {lastRun && (
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_COLORS[lastRun.status]}`}
          >
            {t(`status.${lastRun.status}`)}
          </span>
        )}
      </div>
      {lastRun ? (
        <div className="text-muted-foreground mt-3 space-y-1 text-sm">
          <p>
            {t("lastRun", {
              date: format.dateTime(new Date(lastRun.startedAt), {
                dateStyle: "medium",
                timeStyle: "short",
              }),
            })}
          </p>
          <p>
            {t("counts", {
              created: lastRun.created,
              updated: lastRun.updated,
              skipped: lastRun.skipped,
              failed: lastRun.failed,
            })}
          </p>
          <p className="text-xs">{t("trigger", { trigger: lastRun.trigger })}</p>
        </div>
      ) : (
        <p className="text-muted-foreground mt-3 text-sm">{t("never")}</p>
      )}
    </section>
  )
}
