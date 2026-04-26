'use client'

import { useEffect, useState } from 'react'

import { apiFetch } from '@/apis/client'

export type Activation = {
  code: string
  isBound: boolean
  isOnline: boolean
  boundAt: string | null
  lastSeenAt: string | null
}

export function useActivation() {
  const [activation, setActivation] = useState<Activation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = async () => {
    try {
      const data = await apiFetch<Activation>('/v1/agent/activation/', {
        method: 'POST',
      })
      setActivation(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activation')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  return { activation, error, loading, refresh }
}
