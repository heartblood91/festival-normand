import { proxiedClientIp } from "@/lib/rate-limit"

/**
 * Better Auth rate-limits sign-in by the first X-Forwarded-For hop, which the
 * client chooses: the auth route hands it the address our proxy saw instead.
 */
export const CLIENT_IP_HEADER = "x-pel-client-ip"

export const withClientIp =
  (handler: (request: Request) => Promise<Response>) => (request: Request) => {
    const headers = new Headers(request.headers)
    headers.delete(CLIENT_IP_HEADER)
    const ip = proxiedClientIp(request.headers)
    if (ip) headers.set(CLIENT_IP_HEADER, ip)
    return handler(new Request(request, { headers }))
  }
