'use client'

import { useStats } from '@/hooks/useStats'

const fmtG = (g: number): string => {
  if (g >= 1000) return `${(g / 1000).toFixed(1)}kg`
  if (g >= 10) return `${g.toFixed(0)}g`
  if (g >= 1) return `${g.toFixed(1)}g`
  if (g === 0) return '0g'
  return `${(g * 1000).toFixed(0)}mg`
}

/**
 * Lifetime totals — this is what the User row carries cumulatively,
 * different from the dashboard's 30-day window.
 */
const LifetimeStats = () => {
  const { stats } = useStats()
  const totals = stats?.totals
  const emitted = totals?.gCo2Emitted ?? 0
  const saved = totals?.gCo2Saved ?? 0
  const points = totals?.points ?? 0

  return (
    <section>
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2 px-1">
        Lifetime
      </h2>
      <div className="grid grid-cols-3 gap-3">
        <Pill label="Emitted" value={fmtG(emitted)} accent="text-gray-700" />
        <Pill label="Saved" value={fmtG(saved)} accent="text-sky-600" />
        <Pill
          label="Points"
          value={points.toLocaleString()}
          accent="text-emerald-600"
        />
      </div>
    </section>
  )
}

const Pill = ({
  label,
  value,
  accent,
}: {
  label: string
  value: string
  accent: string
}) => (
  <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 text-center">
    <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
      {label}
    </p>
    <p className={`text-lg font-bold tabular-nums mt-1 ${accent}`}>{value}</p>
  </div>
)

export default LifetimeStats
