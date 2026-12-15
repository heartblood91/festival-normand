import { describe, expect, it } from "vitest"
import {
  programmeHref,
  readProgrammeFilters,
  readProgrammeSearch,
  toggleNight,
  withoutProgrammeFilters,
  withProgrammeFilters,
  withProgrammeSearch,
} from "./programme-url"

const url = (query: string) => new URLSearchParams(query)

describe("readProgrammeFilters", () => {
  it("reads every filter from the URL", () => {
    expect(
      readProgrammeFilters(
        url("dept=calvados&category=visites&date=21,22&accessible=true&theme=jardins&pass=true")
      )
    ).toEqual({
      dept: "calvados",
      category: "visites",
      dates: ["21", "22"],
      accessible: true,
      theme: "jardins",
      pass: true,
    })
  })

  it("gives empty filters for an empty URL", () => {
    expect(readProgrammeFilters(url(""))).toEqual({
      dept: "",
      category: "",
      dates: [],
      accessible: false,
      theme: "",
      pass: false,
    })
  })

  it("trims the text search", () => {
    expect(readProgrammeSearch(url("search=%20Caen%20"))).toBe("Caen")
    expect(readProgrammeSearch(url(""))).toBe("")
  })
})

describe("withProgrammeFilters", () => {
  it("changes one filter, keeps the rest and goes back to page 1", () => {
    const next = withProgrammeFilters(url("dept=eure&search=caen&page=3&view=map&edition=past"), {
      category: "visites",
    })
    expect(next.toString()).toBe("dept=eure&search=caen&view=map&edition=past&category=visites")
  })

  it("removes a filter set back to its default", () => {
    const next = withProgrammeFilters(url("dept=eure&accessible=true&date=21"), {
      dept: "",
      accessible: false,
      dates: [],
    })
    expect(next.toString()).toBe("")
  })

  it("does not change the URL it reads", () => {
    const current = url("dept=eure")
    withProgrammeFilters(current, { dept: "orne" })
    expect(current.toString()).toBe("dept=eure")
  })
})

describe("withProgrammeSearch", () => {
  it("sets, trims and removes the search", () => {
    expect(withProgrammeSearch(url("page=2"), " Bayeux ").toString()).toBe("search=Bayeux")
    expect(withProgrammeSearch(url("search=Bayeux&dept=orne"), "").toString()).toBe("dept=orne")
  })
})

describe("withoutProgrammeFilters", () => {
  it("clears filters and search but keeps the edition, the view and the distance sort", () => {
    const next = withoutProgrammeFilters(
      url(
        "dept=eure&category=visites&date=21&accessible=true&theme=x&pass=true&search=caen&page=2&edition=past&view=map&lat=49.18&lng=-0.37&near=Caen"
      )
    )
    expect(next.toString()).toBe("edition=past&view=map&lat=49.18&lng=-0.37&near=Caen")
  })
})

describe("toggleNight", () => {
  const order = ["21", "22", "23"]

  it("adds a night in the edition's order", () => {
    expect(toggleNight(["23"], "21", order)).toEqual(["21", "23"])
  })

  it("removes a selected night", () => {
    expect(toggleNight(["21", "22"], "21", order)).toEqual(["22"])
  })
})

describe("programmeHref", () => {
  it("builds the programme path with or without a query", () => {
    expect(programmeHref(url("dept=eure"))).toBe("/evenements?dept=eure")
    expect(programmeHref(url(""))).toBe("/evenements")
  })
})
