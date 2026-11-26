export const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

export const popupHtml = (rawTitle: string, rawBody: string, href?: string) => {
  const title = escapeHtml(rawTitle)
  const body = escapeHtml(rawBody)
  const link = href
    ? `<a href="${href}" style="display:block;margin-top:6px;color:#f59e0b;font-weight:600;text-decoration:none;">${body} →</a>`
    : `<p style="margin:0;color:#94a3b8;font-size:12px;">${body}</p>`
  // Self-contained dark background to match the rest of the site;
  // globals.css forces .mapboxgl-popup-content to bg-transparent.
  return `<div style="background:#1e293b;border-radius:8px;padding:10px 12px;min-width:180px;font-family:Inter,sans-serif;color:#e2e8f0;"><p style="margin:0 0 4px;font-size:14px;font-weight:700;line-height:1.3;">${title}</p>${link}</div>`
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
  // Mapbox keeps an existing aria-label instead of its generic "Map marker".
  el.setAttribute("aria-label", label ? `${label}. ${name}` : name)
  const dot = document.createElement("span")
  dot.style.cssText = `width:${size}px;height:${size}px;background:${color};border:${size > 12 ? 3 : 1}px solid ${ring};border-radius:50%;box-shadow:0 2px 12px rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;color:#0f172a;font:700 12px Inter,sans-serif;`
  if (label) dot.textContent = label
  el.append(dot)
  return el
}
