import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const ROOTS = [join("app", "[locale]", "admin"), join("components", "admin")]

// Amber is the admin's accent (buttons, active marker, focus ring, badges), never its ink.
const COLOURED_INK = /(?<![\w-])text-(?:amber|yellow|orange)-\d+|(?<![\w-])text-primary(?![\w-])/

// Icons only, all hidden from screen readers: rating stars, "featured" star, active menu icon,
// mark in front of the list the assistant is sure about.
const ICONS: Record<string, number> = {
  "components/admin/events/admin-events-page.tsx": 1,
  "components/admin/layout/sidebar-nav-item.tsx": 1,
  "components/admin/reviews/admin-reviews-page.tsx": 1,
  "components/admin/todo/todo-board.tsx": 1,
}

const sources = ROOTS.flatMap((root) =>
  readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(root, file))
)

describe("admin ink", () => {
  it("writes no text in amber", () => {
    const found = sources.flatMap((file) => {
      const lines = readFileSync(file, "utf8")
        .split("\n")
        .map((line, index) => ({ line, at: `${file}:${index + 1}` }))
        .filter(({ line }) => COLOURED_INK.test(line))
      return lines.length > (ICONS[file] ?? 0) ? lines.map(({ at }) => at) : []
    })
    expect(found).toEqual([])
  })
})
