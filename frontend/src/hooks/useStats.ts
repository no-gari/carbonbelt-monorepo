'use client'

import { useEffect, useState } from 'react'

import { apiFetch } from '@/apis/client'

export type DailyPoint = {
  date: string
  cloudG: number
  localG: number
  savedG: number
  points: number
  cloudCount: number
  localCount: number
}

export type ProviderBucket = {
  kind: 'cloud' | 'local'
  providerId: string
  gCo2: number
  count: number
}

export type Stats = {
  totals: {
    gCo2Emitted: number
    gCo2Saved: number
    points: number
    inferences: number
    localInferences: number
    cloudInferences: number
  }
  daily: DailyPoint[]
  byProvider: ProviderBucket[]
}

const POLL_INTERVAL_MS = 10_000

export function useStats(days = 30) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = async () => {
    try {
      const data = await apiFetch<Stats>(`/v1/me/stats/?days=${days}`)
      setStats(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stats')
    }
  }

  useEffect(() => {
    let cancelled = false
    const tick = async () => {
      if (cancelled) return
      await refresh()
    }
    tick()
    const id = window.setInterval(tick, POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days])

  return { stats, error, refresh }
}
