'use client'

import { useEffect, useState } from 'react'

import { apiFetch } from '@/apis/client'

export type Me = {
  id: number
  wallet: string | null
  email: string
  socialKind: string
  dateJoined: string
}

export function useMe() {
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const data = await apiFetch<Me>('/v1/user/me/')
        if (!cancelled) setMe(data)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load profile')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return { me, error }
}
