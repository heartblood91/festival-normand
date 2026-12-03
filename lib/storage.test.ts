import { describe, it, expect, vi, beforeEach } from "vitest"

const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }))

import { uploadImageFromUrl } from "./storage"

describe("uploadImageFromUrl", () => {
  beforeEach(() => {
    mockFetch.mockReset()
    vi.stubGlobal("fetch", mockFetch)
  })

  it.each([
    "http://127.0.0.1/photo.jpg",
    "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/photo.jpg",
    "http://10.0.0.5/photo.jpg",
    "file:///etc/passwd",
    "https://photos.example.org:8443/photo.jpg",
    "/../.env",
  ])("never fetches %s", async (url) => {
    await expect(uploadImageFromUrl(url, "cover")).rejects.toThrow()
    expect(mockFetch).not.toHaveBeenCalled()
  })
})
