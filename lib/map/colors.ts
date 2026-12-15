// MapLibre paints on a canvas and popups are raw HTML, so CSS variables cannot reach them:
// these repeat the editorial tokens of app/globals.css (--primary, --ed-cream, --ed-bone…).
// On the OpenFreeMap dark tiles (#0c0c0c to #555 roads) amber keeps at least 3.1:1 and cream 9:1.
export const MAP_COLORS = {
  amber: "#f0904a",
  amberSoft: "#f5b07a",
  ink: "#06091a",
  cream: "#f4ebd9",
  bone: "#dcd4be",
  panel: "#121a30",
  panelBorder: "rgba(240,144,74,.35)",
  /** The visitor (--ed-visitor): their position, and the parcours' start and return point. */
  visitor: "#38bdf8",
  white: "#ffffff",
} as const
