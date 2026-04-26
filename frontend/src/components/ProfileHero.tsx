'use client'

import toast from 'react-hot-toast'

import { useMe } from '@/hooks/useMe'

const shorten = (addr: string | null | undefined): string => {
  if (!addr) return '—'
  if (addr.length < 14) return addr
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`
}

const formatJoined = (iso: string | undefined): string => {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString(undefined, { month: 'short', year: 'numeric' })
}

const ProfileHero = () => {
  const { me } = useMe()
  const wallet = me?.wallet ?? null

  const onCopyWallet = async () => {
    if (!wallet) return
    try {
      await navigator.clipboard.writeText(wallet)
      toast.success('Wallet address copied')
    } catch {
      toast.error('Could not copy')
    }
  }

  return (
    <section className="relative overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-gray-900 via-gray-800 to-emerald-900 text-white shadow-lg">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center text-xl">
          ⬢
        </div>
        <div className="flex-1 min-w-0">
          <button
            onClick={onCopyWallet}
            className="block text-left max-w-full"
            disabled={!wallet}
          >
            <p className="font-mono text-sm text-white/95 truncate">
              {shorten(wallet)}
            </p>
            <p className="text-[10px] text-emerald-300/90 mt-0.5">
              Tap to copy wallet
            </p>
          </button>
        </div>

        <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-200 px-2 py-1 rounded-full text-[10px] font-medium ring-1 ring-emerald-400/20">
          <CheckIcon /> World ID
        </span>
      </div>

      {me?.dateJoined && (
        <p className="text-[11px] text-gray-300 mt-3">
          Member since {formatJoined(me.dateJoined)}
        </p>
      )}
    </section>
  )
}

const CheckIcon = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-2.5 h-2.5"
  >
    <path d="M3 8.5l3 3 7-7" />
  </svg>
)

export default ProfileHero
