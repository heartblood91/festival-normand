import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { RatingStars } from "@/components/event-detail/rating-stars"

const fills = (value: number) =>
  [
    ...renderToStaticMarkup(<RatingStars value={value} label="x" />).matchAll(
      /data-fill="([\d.]+)"/g
    ),
  ].map((m) => Number(m[1]))

describe("RatingStars", () => {
  it("shows a half star for a 4.5 average (4.6 rounded)", () => {
    expect(fills(4.5)).toEqual([1, 1, 1, 1, 0.5])
  })

  it("fills whole stars for whole ratings", () => {
    expect(fills(3)).toEqual([1, 1, 1, 0, 0])
    expect(fills(5)).toEqual([1, 1, 1, 1, 1])
  })
})
