import { MAP_COLORS } from "@/lib/map/colors"

export const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

export const popupHtml = (rawTitle: string, rawBody: string, href?: string) => {
  const { amber, bone, cream, panel, panelBorder } = MAP_COLORS
  const title = escapeHtml(rawTitle)
  const body = escapeHtml(rawBody)
  const link = href
    ? `<a href="${href}" style="display:block;margin-top:6px;color:${amber};font-weight:600;text-decoration:none;">${body} →</a>`
    : `<p style="margin:0;color:${bone};font-size:0.8125rem;">${body}</p>`
  // Self-contained dark background to match the rest of the site;
  // globals.css forces .maplibregl-popup-content to bg-transparent.
  return `<div style="background:${panel};border:1px solid ${panelBorder};padding:10px 12px;min-width:180px;font-family:Inter,sans-serif;color:${cream};"><p style="margin:0 0 4px;font-size:0.875rem;font-weight:700;line-height:1.3;">${title}</p>${link}</div>`
}

export const buildMarker = (
  name: string,
  color: string,
  size: number,
  ring: string,
  label?: string
) => {
  // The wrapper is the hit area (globals.css: 24px, 44px on touch screens); the dot keeps its size.
  const el = document.createElement("div")
  el.className = "pel-map-target"
  // MapLibre keeps an existing aria-label instead of its generic "Map marker".
  el.setAttribute("aria-label", label ? `${label}. ${name}` : name)
  const dot = document.createElement("span")
  dot.style.cssText = `width:${size}px;height:${size}px;background:${color};border:${size > 12 ? 3 : 1}px solid ${ring};border-radius:50%;box-shadow:0 2px 12px rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;color:${MAP_COLORS.ink};font:700 12px Inter,sans-serif;`
  if (label) dot.textContent = label
  el.append(dot)
  return el
}

/**
 * The parcours' start and return point: the visitor's blue dot, as their position on the
 * event maps, a little larger so it stays easy to find among the numbered stops.
 */
export const buildStartMarker = (name: string) => {
  const el = buildMarker(name, MAP_COLORS.visitor, 20, MAP_COLORS.white)
  el.classList.add("pel-map-start")
  return el
}
