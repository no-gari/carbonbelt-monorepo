'use client'

import { useRouter } from 'next/navigation'

import { COOKIE_KEYS } from '@/constants/cookie-keys'
import { clientCookie } from '@/stores/cookie/store'

/**
 * Stateless logout: drop the JWT cookies and bounce to /login.
 * Mirrors the tboo mypage logout button.
 */
const LogoutButton = () => {
  const router = useRouter()

  const handleLogout = () => {
    clientCookie.remove(COOKIE_KEYS.AUTH.ACCESS_TOKEN, { path: '/' })
    clientCookie.remove(COOKIE_KEYS.AUTH.REFRESH_TOKEN, { path: '/' })
    router.push('/login')
  }

  return (
    <button
      onClick={handleLogout}
      className="w-full text-left text-sm font-medium text-red-600 hover:text-red-700 py-1"
    >
      Log out
    </button>
  )
}

export default LogoutButton
