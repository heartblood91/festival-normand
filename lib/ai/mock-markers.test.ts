import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// The e2e OpenRouter mock answers by spotting a phrase of each prompt. A prompt
// rewritten without that phrase gets the mock's 503 and the AI specs fail far
// from the cause, so every marker is checked against the file it names.
const MOCK = readFileSync(join(process.cwd(), "e2e/helpers/mock-openrouter.mjs"), "utf8")
const MARKERS = [
  ...MOCK.matchAll(/\/\/ Written in the .+? \((\S+\.ts)\)\.\nconst (\w+_PROMPT_MARKER) = "(.+)"/g),
].map(([, file, name, marker]) => ({ file, name, marker }))

describe("e2e OpenRouter mock markers", () => {
  it("finds every prompt marker of the mock", () => {
    expect(MARKERS.map(({ name }) => name)).toEqual(
      expect.arrayContaining([
        "QUALITY_PROMPT_MARKER",
        "ALT_PROMPT_MARKER",
        "SPELLING_PROMPT_MARKER",
        "MODERATION_PROMPT_MARKER",
        "FALC_PROMPT_MARKER",
      ])
    )
  })

  it.each(MARKERS)("$name still appears in $file", ({ file, marker }) => {
    expect(readFileSync(join(process.cwd(), file), "utf8")).toContain(marker)
  })
})
