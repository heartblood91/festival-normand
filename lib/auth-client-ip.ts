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
    // Rebuilt from its parts: on Node 24, `new Request(request)` throws on Next's request
    // ("Cannot read private member #state"), which turned every auth call into a 500.
    const hasBody = request.method !== "GET" && request.method !== "HEAD"
    return handler(
      new Request(request.url, {
        method: request.method,
        headers,
        body: hasBody ? request.body : null,
        signal: request.signal,
        ...(hasBody ? { duplex: "half" } : {}),
      } as RequestInit),
    )
  }
