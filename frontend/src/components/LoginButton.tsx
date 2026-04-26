'use client'

import { useState } from 'react'

import { useRouter } from 'next/navigation'

import { MiniKit } from '@worldcoin/minikit-js'
import { jwtDecode } from 'jwt-decode'
import toast from 'react-hot-toast'

import { COOKIE_KEYS } from '@/constants/cookie-keys'
import { clientCookie } from '@/stores/cookie/store'
import { calcMaxAge } from '@/utils/middleware/calc-max-age'
import { getJwtCookieOptions } from '@/utils/middleware/get-jwt-cookie-option'

const LoginButton = () => {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const signInWithWallet = async () => {
    setIsLoading(true)

    try {
      // Step 1: Get nonce from our Next.js API (sets httpOnly cookie)
      const res = await fetch('/api/nonce')
      const { nonce } = (await res.json()) as { nonce: string }

      // Step 2: Trigger SIWE wallet auth via MiniKit
      const { finalPayload } = await MiniKit.commandsAsync.walletAuth({
        nonce,
        requestId: '0',
        expirationTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        notBefore: new Date(Date.now() - 24 * 60 * 60 * 1000),
        statement: 'Sign in to Carbonbelt Mini App',
      })

      if (finalPayload.status === 'error') {
        toast.error('Authentication cancelled.')
        setIsLoading(false)
        return
      }

      // Step 3: Verify with our backend (Next.js → Django)
      const response = await fetch('/api/complete-siwe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload: finalPayload, nonce }),
      })

      const result = (await response.json()) as {
        isValid?: boolean
        tokens?: { accessToken?: string; refreshToken?: string }
        message?: string
      }

      if (!result.isValid || !result.tokens) {
        toast.error(result.message || 'Sign-in failed.')
        return
      }

      const { accessToken, refreshToken } = result.tokens
      if (accessToken && refreshToken) {
        const decodedAccess = jwtDecode<{ exp?: number }>(accessToken)
        const decodedRefresh = jwtDecode<{ exp?: number }>(refreshToken)

        clientCookie.set(
          COOKIE_KEYS.AUTH.ACCESS_TOKEN,
          accessToken,
          getJwtCookieOptions(calcMaxAge({ exp: decodedAccess?.exp })),
        )
        clientCookie.set(
          COOKIE_KEYS.AUTH.REFRESH_TOKEN,
          refreshToken,
          getJwtCookieOptions(calcMaxAge({ exp: decodedRefresh?.exp })),
        )
      }

      router.push('/')
    } catch (err) {
      console.error('Sign in error:', err)
      const message = err instanceof Error ? err.message : 'Sign-in failed.'
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <button
      onClick={signInWithWallet}
      disabled={isLoading}
      className="w-full bg-emerald-600 text-white text-lg font-bold py-4 rounded-xl shadow-lg hover:bg-emerald-700 transition-colors active:scale-95 transform duration-150 disabled:opacity-60"
    >
      {isLoading ? 'Signing in…' : 'Sign in with World App'}
    </button>
  )
}

export default LoginButton
