import { A11Y_STORAGE_KEY, LEGACY_CONTRAST_KEY } from "@/lib/a11y/preferences"

/**
 * Inline <head> script: applies the visitor's display preferences before the first paint, so
 * a large text or high contrast page never flashes in its default look. Without a saved choice
 * it follows the device: "more contrast" requests and the iOS larger text setting. Mirrors
 * parsePreferences / applyPreferences (lib/a11y/preferences.ts); prepaint.test.ts keeps them in step.
 * Plain ES5: it runs before any bundle and must never throw.
 */
export const A11Y_PREPAINT_SCRIPT = `(function () {
  var root = document.documentElement
  var read = function (key) {
    try { return localStorage.getItem(key) } catch (e) { return null }
  }
  try {
    var saved = null
    try { saved = JSON.parse(read(${JSON.stringify(A11Y_STORAGE_KEY)})) } catch (e) {}
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = null
    var size = saved ? saved.textSize : 100
    var contrast = saved ? saved.contrast : "default"
    var reading = saved ? saved.reading : "default"
    var detected = []
    if (!saved) {
      if (read(${JSON.stringify(LEGACY_CONTRAST_KEY)}) === "true") contrast = "high"
      else if (window.matchMedia && matchMedia("(prefers-contrast: more)").matches) {
        contrast = "high"
        detected.push("contrast")
      }
      if (navigator.maxTouchPoints > 0 && window.CSS && CSS.supports("font", "-apple-system-body")) {
        var probe = document.createElement("span")
        probe.style.font = "-apple-system-body"
        root.appendChild(probe)
        var ratio = parseFloat(getComputedStyle(probe).fontSize) / 17
        root.removeChild(probe)
        size = ratio >= 1.45 ? 150 : ratio >= 1.2 ? 125 : 100
        if (size !== 100) detected.push("text-size")
      }
    }
    if (size === 125 || size === 150) root.setAttribute("data-text-size", String(size))
    if (contrast === "high") root.classList.add("high-contrast")
    if (reading === "falc") root.setAttribute("data-reading", "falc")
    if (detected.length) root.setAttribute("data-a11y-detected", detected.join(" "))
  } catch (e) {}
})()`
