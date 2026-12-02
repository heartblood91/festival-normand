import { toNextJsHandler } from "better-auth/next-js"
import { auth } from "@/lib/auth"
import { withClientIp } from "@/lib/auth-client-ip"

const handlers = toNextJsHandler(auth)

export const GET = withClientIp(handlers.GET)
export const POST = withClientIp(handlers.POST)
