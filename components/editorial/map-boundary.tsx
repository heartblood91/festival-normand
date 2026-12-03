"use client"

import { Component, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Notice } from "@/components/editorial/notice"
import { cn } from "@/lib/utils"

export const MapUnavailable = ({ className }: { className?: string }) => {
  const t = useTranslations("a11y")
  // No live region: the page's own status lines (e.g. "Me situer") keep that role.
  return <Notice className={cn("my-4", className)}>{t("mapUnavailable")}</Notice>
}

type MapBoundaryProps = { children: ReactNode; className?: string }

/**
 * Mapbox throws while starting when WebGL is missing or the token is absent: the
 * failure stays inside the map instead of reaching the page's error boundary.
 */
export class MapBoundary extends Component<MapBoundaryProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError = () => ({ failed: true })

  render = () =>
    this.state.failed ? <MapUnavailable className={this.props.className} /> : this.props.children
}
