'use client'

import { useEffect, useState } from 'react'

import { apiFetch } from '@/apis/client'

export type AgentStatus = {
  code: string | null
  isBound: boolean
  isOnline: boolean
  lastSeenAt: string | null
}

const POLL_INTERVAL_MS = 5_000

export function useAgentStatus() {
  const [status, setStatus] = useState<AgentStatus | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = async () => {
    try {
      const data = await apiFetch<AgentStatus>('/v1/agent/status/')
      setStatus(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load status')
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
  }, [])

  return { status, error, refresh }
}
