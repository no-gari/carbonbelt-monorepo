'use client'

import { useState } from 'react'

import toast from 'react-hot-toast'

import { ApiError, apiFetch } from '@/apis/client'
import { useActivation } from '@/hooks/useActivation'
import { useAgentStatus } from '@/hooks/useAgentStatus'

const formatRelative = (iso: string | null | undefined): string => {
  if (!iso) return 'never'
  const t = new Date(iso).getTime()
  const diffSec = Math.max(0, (Date.now() - t) / 1000)
  if (diffSec < 60) return 'just now'
  if (diffSec < 60 * 60) return `${Math.floor(diffSec / 60)} min ago`
  if (diffSec < 24 * 60 * 60) return `${Math.floor(diffSec / 3600)} h ago`
  return new Date(iso).toLocaleDateString()
}

const formatHours = (sec: number): string =>
  `${Math.ceil(sec / 3600)}h`

const ActivationSummary = () => {
  const { activation, refresh } = useActivation()
  const { status } = useAgentStatus()
  const isOnline = !!status?.isOnline
  const lastSeenAt = status?.lastSeenAt

  const [confirming, setConfirming] = useState(false)
  const [resetting, setResetting] = useState(false)

  const code = activation?.code ?? '—'

  const onCopy = async () => {
    if (!activation?.code) return
    try {
      await navigator.clipboard.writeText(activation.code)
      toast.success('Code copied')
    } catch {
      toast.error('Could not copy')
    }
  }

  const onReset = async () => {
    setResetting(true)
    try {
      await apiFetch('/v1/agent/activation/reset/', { method: 'POST' })
      await refresh()
      toast.success('Agent unbound — re-pair on the new machine.')
      setConfirming(false)
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.body.detail === 'rate_limited' &&
        typeof err.body.retryAfterSeconds === 'number'
      ) {
        toast.error(
          `Try again in ${formatHours(err.body.retryAfterSeconds as number)}.`,
        )
      } else {
        toast.error(err instanceof Error ? err.message : 'Reset failed')
      }
    } finally {
      setResetting(false)
    }
  }

  return (
    <section>
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2 px-1">
        Activation
      </h2>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <button onClick={onCopy} className="text-left min-w-0">
              <code className="block text-base font-mono font-bold tracking-wider text-gray-900">
                {code}
              </code>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Last activated {formatRelative(lastSeenAt)}
              </p>
            </button>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-1 rounded-full ${
                isOnline
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-gray-100 text-gray-500'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'
                }`}
              />
              {isOnline ? 'Active' : 'Idle'}
            </span>
          </div>
        </div>

        {activation?.isBound && !confirming && (
          <button
            onClick={() => setConfirming(true)}
            className="w-full text-left text-xs font-medium text-gray-500 hover:text-gray-700 px-5 py-3 border-t border-gray-100"
          >
            Move to a new machine →
          </button>
        )}

        {confirming && (
          <div className="px-5 py-4 border-t border-gray-100 bg-amber-50/50 space-y-3">
            <p className="text-xs text-amber-900 leading-relaxed">
              This unbinds your code from the current machine so you can
              re-pair it elsewhere. Limited to once every 24 hours.
            </p>
            <div className="flex gap-2">
              <button
                onClick={onReset}
                disabled={resetting}
                className="flex-1 bg-amber-600 text-white text-xs font-semibold py-2 rounded-lg hover:bg-amber-700 disabled:opacity-50"
              >
                {resetting ? 'Resetting…' : 'Reset'}
              </button>
              <button
                onClick={() => setConfirming(false)}
                disabled={resetting}
                className="flex-1 bg-white border border-gray-200 text-gray-700 text-xs font-semibold py-2 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export default ActivationSummary
