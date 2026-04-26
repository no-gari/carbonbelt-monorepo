import { NextRequest, NextResponse } from 'next/server'

import { jwtDecode } from 'jwt-decode'

import { ENV } from '@/configs/env'
import { COOKIE_KEYS } from '@/constants/cookie-keys'
import { calcMaxAge } from '@/utils/middleware/calc-max-age'
import { getJwtCookieOptions } from '@/utils/middleware/get-jwt-cookie-option'
import { matchingPath } from '@/utils/middleware/matching-path'

const PATHS = {
  AUTH: ['/', '/mypage', '/setup'],
  UN_AUTH: ['/login'],
}

export async function middleware(request: NextRequest) {
  const { nextUrl, cookies: requestCookies, url } = request
  const { pathname } = nextUrl

  // Skip static / api / asset paths
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.match(/\.(ico|png|jpg|jpeg|svg|gif|webp|woff|woff2|ttf|eot)$/)
  ) {
    return NextResponse.next()
  }

  const accessToken = requestCookies.get(COOKIE_KEYS.AUTH.ACCESS_TOKEN)?.value
  const refreshToken = requestCookies.get(COOKIE_KEYS.AUTH.REFRESH_TOKEN)?.value

  // jwtDecode throws on malformed tokens (e.g. cookies copied across origins
  // or truncated). Swallow it and treat the access token as expired so the
  // refresh path or login redirect can recover.
  let decodedAccessExp = 0
  if (accessToken) {
    try {
      decodedAccessExp = jwtDecode<{ exp?: number }>(accessToken).exp ?? 0
    } catch {
      decodedAccessExp = 0
    }
  }
  const accessExp1HourBefore = decodedAccessExp - 3600
  const isTryRefresh =
    refreshToken && (!accessToken || Date.now() / 1000 >= accessExp1HourBefore)

  let refreshedAccess: string | undefined
  let refreshedRefresh: string | undefined
  let isRefreshError = false

  if (isTryRefresh) {
    try {
      const refreshResponse = await fetch(
        `${ENV.API_BASE_URL}/v1/user/refresh/`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        },
      )

      if (refreshResponse.ok) {
        const data = (await refreshResponse.json()) as {
          accessToken?: string
          refreshToken?: string
        }
        refreshedAccess = data.accessToken
        refreshedRefresh = data.refreshToken || refreshToken
      } else {
        isRefreshError = true
      }
    } catch (err) {
      console.error('Token refresh error:', err)
      isRefreshError = true
    }
  }

  const response = NextResponse.next({ request })
  const { cookies: responseCookies } = response

  if (isRefreshError) {
    responseCookies.delete(COOKIE_KEYS.AUTH.ACCESS_TOKEN)
    responseCookies.delete(COOKIE_KEYS.AUTH.REFRESH_TOKEN)
  }

  if (refreshedAccess && refreshedRefresh) {
    let accessExp: number | undefined
    let refreshExp: number | undefined
    try {
      accessExp = jwtDecode<{ exp?: number }>(refreshedAccess).exp
      refreshExp = jwtDecode<{ exp?: number }>(refreshedRefresh).exp
    } catch {
      // Backend returned a malformed token — drop everything and force re-login.
      responseCookies.delete(COOKIE_KEYS.AUTH.ACCESS_TOKEN)
      responseCookies.delete(COOKIE_KEYS.AUTH.REFRESH_TOKEN)
      return response
    }
    responseCookies.set(
      COOKIE_KEYS.AUTH.ACCESS_TOKEN,
      refreshedAccess,
      getJwtCookieOptions(calcMaxAge({ exp: accessExp })),
    )
    responseCookies.set(
      COOKIE_KEYS.AUTH.REFRESH_TOKEN,
      refreshedRefresh,
      getJwtCookieOptions(calcMaxAge({ exp: refreshExp })),
    )
  }

  const finalAccessToken = refreshedAccess || (isRefreshError ? undefined : accessToken)
  const finalRefreshToken = refreshedRefresh || (isRefreshError ? undefined : refreshToken)
  const isLogin = !!finalAccessToken && !!finalRefreshToken

  if (!isLogin && matchingPath(PATHS.AUTH, pathname)) {
    return NextResponse.redirect(new URL(`/login?returnUrl=${pathname}`, url))
  }

  if (isLogin && matchingPath(PATHS.UN_AUTH, pathname)) {
    return NextResponse.redirect(new URL('/', url))
  }

  return response
}

export const config = {
  matcher: [
    {
      source:
        '/((?!api|_next/static|_next/image|sitemap.xml|robots.txt|manifest.json|icons|videos|fonts|images|favicon.ico).*)',
    },
  ],
}
