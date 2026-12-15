/** A marker as drawn on screen: its anchor point and the width of its hit area, in pixels. */
export type ScreenPin = { x: number; y: number; width: number }

export type PixelOffset = [number, number]

type PopupAnchor =
  | "center"
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"

const GAP = 4

const touching = (a: ScreenPin, b: ScreenPin) =>
  Math.hypot(a.x - b.x, a.y - b.y) < (a.width + b.width) / 2 + GAP

/** Groups of indexes whose pins touch, directly or through another pin, in input order. */
const touchingGroups = (pins: ScreenPin[]) => {
  const groupOf = pins.map((_, index) => index)
  const root = (index: number): number => (groupOf[index] === index ? index : root(groupOf[index]))
  pins.forEach((a, i) => {
    for (let j = i + 1; j < pins.length; j++) {
      if (touching(a, pins[j])) groupOf[root(j)] = root(i)
    }
  })
  const groups = new Map<number, number[]>()
  pins.forEach((_, index) => groups.set(root(index), [...(groups.get(root(index)) ?? []), index]))
  return [...groups.values()]
}

/**
 * Screen offsets that set apart pins drawn on top of each other (two stops a few kilometres
 * apart on a regional map): each group of touching pins is laid out in one row around its
 * centre, in input order, so every pin stays visible and reachable. Other pins keep [0, 0].
 */
export const spreadOffsets = (pins: ScreenPin[]): PixelOffset[] => {
  const offsets = pins.map((): PixelOffset => [0, 0])
  for (const group of touchingGroups(pins)) {
    if (group.length < 2) continue
    const rowWidth =
      group.reduce((sum, index) => sum + pins[index].width, 0) + GAP * (group.length - 1)
    const centreX = group.reduce((sum, index) => sum + pins[index].x, 0) / group.length
    const centreY = group.reduce((sum, index) => sum + pins[index].y, 0) / group.length
    let left = centreX - rowWidth / 2
    for (const index of group) {
      const pin = pins[index]
      offsets[index] = [left + pin.width / 2 - pin.x, centreY - pin.y]
      left += pin.width + GAP
    }
  }
  return offsets
}

/**
 * A popup offset per anchor that keeps the popup `radius` pixels away from a pin moved by
 * `shift`, as MapLibre does for a plain number offset (diagonals at radius / √2).
 */
export const popupOffsets = (
  radius: number,
  [dx, dy]: PixelOffset
): Record<PopupAnchor, PixelOffset> => {
  const diagonal = radius * Math.SQRT1_2
  return {
    center: [dx, dy],
    top: [dx, dy + radius],
    bottom: [dx, dy - radius],
    left: [dx + radius, dy],
    right: [dx - radius, dy],
    "top-left": [dx + diagonal, dy + diagonal],
    "top-right": [dx - diagonal, dy + diagonal],
    "bottom-left": [dx + diagonal, dy - diagonal],
    "bottom-right": [dx - diagonal, dy - diagonal],
  }
}
