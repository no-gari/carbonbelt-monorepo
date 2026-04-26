import { ENV } from '@/configs/env'
import { COOKIE_KEYS } from '@/constants/cookie-keys'
import { clientCookie } from '@/stores/cookie/store'

export type ApiOptions = RequestInit & { auth?: boolean }

/**
 * Error thrown by `apiFetch` for non-2xx responses. `body` retains the
 * parsed JSON so callers that care about structured fields (e.g. a
 * 429's `retryAfterSeconds`) can read them.
 */
export class ApiError extends Error {
  status: number
  body: Record<string, unknown>

  constructor(message: string, status: number, body: Record<string, unknown>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

/**
 * Thin fetch wrapper for the Django API.
 * Reads the access token from cookies and attaches it as a Bearer header.
 * Throws ApiError on non-2xx responses with the parsed body attached.
 */
export async function apiFetch<T = unknown>(
  path: string,
  { auth = true, headers, ...rest }: ApiOptions = {},
): Promise<T> {
  const url = `${ENV.API_BASE_URL}${path}`
  const finalHeaders = new Headers(headers)
  if (!finalHeaders.has('Content-Type')) {
    finalHeaders.set('Content-Type', 'application/json')
  }
  if (auth) {
    const token = clientCookie.get(COOKIE_KEYS.AUTH.ACCESS_TOKEN) as
      | string
      | undefined
    if (token) finalHeaders.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(url, { ...rest, headers: finalHeaders })

  if (!res.ok) {
    let body: Record<string, unknown> = {}
    try {
      body = (await res.json()) as Record<string, unknown>
    } catch {
      // not json — leave body empty
    }
    const message =
      (body.detail as string) ||
      (body.message as string) ||
      ((body.non_field as string[])?.[0]) ||
      `Request failed: ${res.status}`
    throw new ApiError(message, res.status, body)
  }

  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
