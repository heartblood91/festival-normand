import { useRef, type MouseEvent, type PointerEvent } from "react"

const SWIPE_MIN_PX = 50

/** Horizontal touch swipe: 1 means "next" (finger moving left), -1 means "previous". */
export const useSwipe = (onSwipe: (direction: -1 | 1) => void) => {
  const start = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)

  return {
    onPointerDown: (e: PointerEvent) => {
      swiped.current = false
      start.current = e.pointerType === "touch" ? { x: e.clientX, y: e.clientY } : null
    },
    onPointerUp: (e: PointerEvent) => {
      const from = start.current
      start.current = null
      if (!from) return
      const dx = e.clientX - from.x
      if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= Math.abs(e.clientY - from.y)) return
      swiped.current = true
      onSwipe(dx < 0 ? 1 : -1)
    },
    // The browser took over (vertical scroll, pinch): not a swipe.
    onPointerCancel: () => {
      start.current = null
    },
    onClickCapture: (e: MouseEvent) => {
      if (!swiped.current) return
      swiped.current = false
      e.preventDefault()
      e.stopPropagation()
    },
  }
}
