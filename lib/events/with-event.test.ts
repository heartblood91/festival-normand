import { describe, expect, it } from "vitest"
import { withEvent } from "@/lib/events/with-event"

describe("withEvent", () => {
  it("drops rows whose event was deleted while the list was read", () => {
    const kept = { id: "a", event: { id: "e1" } }
    const orphan = { id: "b", event: null } as unknown as typeof kept
    expect(withEvent([kept, orphan])).toEqual([kept])
  })
})
