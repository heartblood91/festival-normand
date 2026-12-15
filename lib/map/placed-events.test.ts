import { describe, expect, it } from "vitest"
import { idsInView, placedEvents } from "./placed-events"

const bayeux = { id: "bayeux", latitude: 49.28, longitude: -0.7 }
const rouen = { id: "rouen", latitude: 49.44, longitude: 1.1 }

describe("placedEvents", () => {
  it("keeps only events with a position inside Normandy", () => {
    const events = [
      bayeux,
      { id: "none", latitude: null, longitude: null },
      { id: "zero", latitude: 0, longitude: 0 },
      { id: "paris", latitude: 48.85, longitude: 2.35 },
      rouen,
    ]
    expect(placedEvents(events).map(({ id }) => id)).toEqual(["bayeux", "rouen"])
  })
})

describe("idsInView", () => {
  it("lists the events inside the view, in their order", () => {
    expect(idsInView([rouen, bayeux], [-2, 48, 2, 50])).toEqual(["rouen", "bayeux"])
  })

  it("leaves out the events outside the view", () => {
    expect(idsInView([bayeux, rouen], [-1, 49, 0, 49.5])).toEqual(["bayeux"])
  })

  it("keeps an event lying on the edge", () => {
    expect(idsInView([bayeux], [-0.7, 49.28, 0, 50])).toEqual(["bayeux"])
  })
})
