import { describe, it, expect, vi, beforeEach } from "vitest"

const { prismaMock } = vi.hoisted(() => {
  const mockMethods = () => ({
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    deleteMany: vi.fn(),
    count: vi.fn(),
    upsert: vi.fn(),
    updateMany: vi.fn(),
  })

  return {
    prismaMock: {
      event: mockMethods(),
      news: mockMethods(),
      partner: mockMethods(),
      page: mockMethods(),
      adminUser: mockMethods(),
      user: mockMethods(),
      session: mockMethods(),
      account: mockMethods(),
      verification: mockMethods(),
      $connect: vi.fn(),
      $disconnect: vi.fn(),
      $transaction: vi.fn(),
    },
  }
})

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }))

const { sendEmail } = vi.hoisted(() => ({
  sendEmail: vi.fn().mockResolvedValue({ id: "test-id" }),
}))

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendEmail }
  },
}))

import { auth } from "./auth"
import { CLIENT_IP_HEADER, withClientIp } from "./auth-client-ip"

describe("auth account creation", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv("RESEND_API_KEY", "re_test_key")
    prismaMock.verification.create.mockImplementation(async ({ data }) => ({ id: "v1", ...data }))
  })

  it("refuses public sign-up: accounts only come from invitations", async () => {
    const response = await auth.api
      .signUpEmail({
        body: { email: "intruder@example.com", password: "long-password-1", name: "Intruder" },
      })
      .catch((e: Error) => e)

    expect(response).toBeInstanceOf(Error)
    expect(prismaMock.user.create).not.toHaveBeenCalled()
  })

  it("sends no magic link to an unknown address, without telling the caller", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null)

    const response = await auth.api.signInMagicLink({
      body: { email: "hacker@evil.com" },
      headers: new Headers(),
    })

    expect(response).toEqual({ status: true })
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it("sends the magic link to a registered user", async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: "user-1" })

    await auth.api.signInMagicLink({
      body: { email: "admin@pierresenlumieres.fr" },
      headers: new Headers(),
    })

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "admin@pierresenlumieres.fr" })
    )
  })
})

describe("auth client address", () => {
  const seenIp = async (headers: Record<string, string>) => {
    const handler = vi.fn(
      async (request: Request) => new Response(request.headers.get(CLIENT_IP_HEADER))
    )
    const response = await withClientIp(handler)(
      new Request("http://localhost/api/auth/sign-in/email", { method: "POST", headers })
    )
    return response.text()
  }

  it("uses the hop appended by our proxy, not the one chosen by the client", async () => {
    expect(await seenIp({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" })).toBe("203.0.113.7")
  })

  it("drops an address header sent by the client", async () => {
    expect(await seenIp({ [CLIENT_IP_HEADER]: "6.6.6.6" })).toBe("")
  })

  it("forwards a request built by another Request class, as Next's is on Node 24", async () => {
    const original = new Request("http://localhost/api/auth/sign-in/email", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.7" },
      body: '{"email":"a@b.fr"}',
    })
    // Same interface, but `new Request(foreign)` cannot read its private state.
    const foreign = new Proxy(original, {
      get: (target, key) => {
        const value = Reflect.get(target, key, target)
        return typeof value === "function" ? value.bind(target) : value
      },
    })
    const handler = vi.fn(
      async (request: Request) =>
        new Response(`${request.method} ${request.headers.get(CLIENT_IP_HEADER)} ${await request.text()}`)
    )

    const response = await withClientIp(handler)(foreign)

    expect(await response.text()).toBe('POST 203.0.113.7 {"email":"a@b.fr"}')
  })
})
