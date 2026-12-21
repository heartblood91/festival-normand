import type { ComponentProps } from "react"
import { describe, expect, it, vi } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { AdminPagination } from "@/components/admin/shared/admin-pagination"

vi.mock("@/lib/i18n/routing", () => ({
  Link: ({ children, ...props }: ComponentProps<"a">) => <a {...props}>{children}</a>,
}))

const render = (currentPage: number, totalPages: number) =>
  renderToStaticMarkup(
    <AdminPagination
      currentPage={currentPage}
      totalPages={totalPages}
      baseUrl="/admin/events"
      searchParams={{ search: "Château", status: "published", sort: "title", department: "" }}
    />
  )

const linkTo = (html: string, label: string) => {
  const tag = html.match(new RegExp(`<a [^>]*aria-label="${label}"[^>]*>`))?.[0]
  const href = tag?.match(/href="([^"]*)"/)?.[1].replaceAll("&amp;", "&")
  return href ? new URL(href, "http://admin.test") : null
}

describe("AdminPagination", () => {
  it("shows nothing when the results fit on one page", () => {
    expect(render(1, 1)).toBe("")
    expect(render(1, 0)).toBe("")
  })

  it("keeps the search, the filters and the sort, and drops empty ones", () => {
    const next = linkTo(render(1, 3), "Page suivante")
    expect(next?.pathname).toBe("/admin/events")
    expect(Object.fromEntries(next?.searchParams ?? [])).toEqual({
      search: "Château",
      status: "published",
      sort: "title",
      page: "2",
    })
  })

  it("offers no step past the first or the last page", () => {
    expect(linkTo(render(1, 3), "Page précédente")).toBeNull()
    expect(linkTo(render(3, 3), "Page suivante")).toBeNull()
  })

  it("marks the current page and shortens long lists", () => {
    const html = render(10, 40)
    expect(html).toMatch(/aria-current="page"[^>]*><span class="sr-only">Page <\/span>10</)
    expect(linkTo(html, "Page 1")?.searchParams.get("page")).toBe("1")
    expect(linkTo(html, "Page 40")?.searchParams.get("page")).toBe("40")
    expect(linkTo(html, "Page 5")).toBeNull()
    expect(html).toContain("…")
  })
})
