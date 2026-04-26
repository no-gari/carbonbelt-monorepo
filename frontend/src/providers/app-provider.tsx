'use client'

import { PropsWithChildren, useEffect, useState } from 'react'

import { MiniKit } from '@worldcoin/minikit-js'

import { ENV } from '@/configs/env'

/**
 * Mirrors tboo's AppProvider: if MiniKit (the World App webview bridge)
 * isn't available we send the visitor to the landing page. Inside the
 * World App we render children as normal.
 */
export const AppProvider = ({ children }: PropsWithChildren) => {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const check = () => {
      setTimeout(() => {
        if (!MiniKit.isInstalled()) {
          window.location.replace(ENV.LANDING_URL)
          return
        }
        setReady(true)
      }, 0)
    }

    if (typeof window !== 'undefined') {
      if (document.readyState === 'complete') {
        check()
      } else {
        window.addEventListener('load', check)
        return () => window.removeEventListener('load', check)
      }
    }
  }, [])

  if (!ready) return null
  return <>{children}</>
}
