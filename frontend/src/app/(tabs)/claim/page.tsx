'use client'

import { useStats } from '@/hooks/useStats'

import AppHeader from '@/components/AppHeader'

export default function ClaimPage() {
  const { stats } = useStats()
  const points = stats?.totals.points ?? 0

  return (
    <>
      <AppHeader title="Claim" subtitle="Convert points into rewards." />
      <div className="px-5 pt-1 max-w-md mx-auto space-y-4">
        <section className="rounded-3xl p-6 bg-gradient-to-br from-emerald-500 via-emerald-600 to-emerald-700 text-white shadow-lg">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/80">
            Your balance
          </p>
          <p className="text-5xl font-extrabold tracking-tight mt-1.5 tabular-nums">
            {points.toLocaleString()}
          </p>
          <p className="text-xs text-emerald-100/90 mt-1">CB Points</p>
        </section>

        <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
              Coming soon
            </span>
          </div>
          <h2 className="text-base font-bold text-gray-900">
            Token claim is on the way
          </h2>
          <p className="text-sm text-gray-600 mt-2 leading-relaxed">
            Soon you&apos;ll be able to convert these points into on-chain
            tokens you can swap or hold. For now, keep racking them up by
            routing inferences through your local LLM.
          </p>
        </section>

        <section className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-3">
            How points work
          </h3>
          <ul className="space-y-3 text-sm text-gray-700">
            <Bullet>
              <strong>Local LLM call</strong> → grams saved vs. GPT-4o ×{' '}
              <span className="tabular-nums">10</span> = points.
            </Bullet>
            <Bullet>
              <strong>Cloud LLM call</strong> → emissions tracked, but no
              points earned.
            </Bullet>
            <Bullet>
              The bigger the gap between cloud and your local model, the
              more you earn per call.
            </Bullet>
          </ul>
        </section>
      </div>
    </>
  )
}

const Bullet = ({ children }: { children: React.ReactNode }) => (
  <li className="flex gap-2.5">
    <span className="mt-1.5 w-1 h-1 rounded-full bg-emerald-500 shrink-0" />
    <span className="leading-relaxed">{children}</span>
  </li>
)
