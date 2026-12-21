import { describe, expect, it } from "vitest"
import { authErrorMessage, TRY_AGAIN } from "@/lib/auth-error-message"

describe("authErrorMessage", () => {
  it("translates the codes editors can meet", () => {
    expect(authErrorMessage({ status: 401, code: "INVALID_EMAIL_OR_PASSWORD" })).toBe(
      "Email ou mot de passe incorrect."
    )
    expect(authErrorMessage({ status: 400, code: "INVALID_TOKEN" })).toContain("Demandez-en")
  })

  it("explains the rate limit whatever the code", () => {
    expect(authErrorMessage({ status: 429 })).toContain("Trop de tentatives")
  })

  it("never shows an unknown English message", () => {
    expect(authErrorMessage({ status: 500, code: "FAILED_TO_CREATE_SESSION" })).toBe(TRY_AGAIN)
    expect(authErrorMessage(null, "Repli")).toBe("Repli")
  })
})
