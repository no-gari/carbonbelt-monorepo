'use client'

import { useEffect, useState } from 'react'

import toast from 'react-hot-toast'

import { ApiError, apiFetch } from '@/apis/client'

type Activation = {
  code: string
  isBound: boolean
  isOnline: boolean
  boundAt: string | null
  lastSeenAt: string | null
}

const ActivationCode = () => {
  const [activation, setActivation] = useState<Activation | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const loadActivation = async () => {
    try {
      const data = await apiFetch<Activation>('/v1/agent/activation/', {
        method: 'POST',
      })
      setActivation(data)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not issue code')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadActivation()
  }, [])

  const copy = async () => {
    if (!activation?.code) return
    try {
      await navigator.clipboard.writeText(activation.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy code')
    }
  }

  const doReset = async () => {
    setResetting(true)
    try {
      const data = await apiFetch<Activation>(
        '/v1/agent/activation/reset/',
        { method: 'POST' },
      )
      setActivation(data)
      setConfirming(false)
      toast.success('Agent unbound. Re-pair on your new machine.')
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
    <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
      <h2 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
        Activation code
      </h2>

      {loading || !activation ? (
        <p className="text-gray-400 text-sm">Issuing…</p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-4">
            <code className="text-2xl font-mono font-bold tracking-wider text-gray-900">
              {activation.code}
            </code>
            <button
              onClick={copy}
              className="px-3 py-1.5 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800 active:scale-95 transition"
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-3 leading-relaxed">
            Use this code when installing the Carbonbelt OpenClaw plugin on
            your computer. One code per account, locked to one machine.
          </p>

          {activation.isBound && !confirming && (
            <button
              onClick={() => setConfirming(true)}
              className="text-xs text-gray-400 underline underline-offset-4 mt-3 hover:text-gray-600"
            >
              Reset agent (move to a new machine)
            </button>
          )}

          {confirming && (
            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <p className="text-xs text-amber-900 leading-relaxed">
                This unbinds your code from the current machine so you can
                re-pair it elsewhere. Limited to once per 24 hours.
              </p>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={doReset}
                  disabled={resetting}
                  className="flex-1 bg-amber-600 text-white text-sm font-medium py-2 rounded-lg hover:bg-amber-700 disabled:opacity-50"
                >
                  {resetting ? 'Resetting…' : 'Reset'}
                </button>
                <button
                  onClick={() => setConfirming(false)}
                  disabled={resetting}
                  className="flex-1 bg-white border border-gray-200 text-gray-700 text-sm font-medium py-2 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function formatHours(seconds: number): string {
  const hours = Math.ceil(seconds / 3600)
  return `${hours}h`
}

export default ActivationCode
