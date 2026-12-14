"use client"

import { Component, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Notice } from "@/components/editorial/notice"
import { cn } from "@/lib/utils"

type MapUnavailableProps = {
  className?: string
  /** A way on without the map, e.g. the programme as a list. */
  action?: ReactNode
}

export const MapUnavailable = ({ className, action }: MapUnavailableProps) => {
  const t = useTranslations("a11y")
  // No live region: the page's own status lines (e.g. "Me situer") keep that role.
  return (
    <Notice className={cn("my-4", className)}>
      <p>{t("mapUnavailable")}</p>
      {action}
    </Notice>
  )
}

type MapBoundaryProps = { children: ReactNode; className?: string; action?: ReactNode }

/**
 * MapLibre throws while starting when WebGL is missing: the
 * failure stays inside the map instead of reaching the page's error boundary.
 */
export class MapBoundary extends Component<MapBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError = () => ({ failed: true })

  render = () =>
    this.state.failed ? (
      <MapUnavailable className={this.props.className} action={this.props.action} />
    ) : (
      this.props.children
    )
}
