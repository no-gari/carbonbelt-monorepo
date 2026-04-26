import { ResponseCookie } from 'next/dist/compiled/@edge-runtime/cookies'

import { CookieSetOptions } from '@/stores/cookie/store'

export const getJwtCookieOptions = (
  maxAge?: number,
): Partial<ResponseCookie> & CookieSetOptions => ({
  sameSite: 'strict',
  path: '/',
  httpOnly: false,
  secure: process.env.NODE_ENV === 'production',
  ...(maxAge && { maxAge }),
})
