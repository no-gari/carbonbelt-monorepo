'use client'

import { useStats } from '@/hooks/useStats'

const formatG = (g: number): string => {
  if (g >= 1000) return `${(g / 1000).toFixed(1)}kg`
  if (g >= 10) return `${g.toFixed(0)}g`
  if (g >= 1) return `${g.toFixed(1)}g`
  return `${(g * 1000).toFixed(0)}mg`
}

const StatStrip = () => {
  const { stats } = useStats()

  const { points, saved, calls } = stats
    ? {
        points: stats.totals.points,
        saved: stats.totals.gCo2Saved,
        calls: stats.totals.inferences,
      }
    : { points: 0, saved: 0, calls: 0 }

  return (
    <section className="grid grid-cols-3 gap-3">
      <Pill label="Points" value={points.toLocaleString()} accent="emerald" />
      <Pill label="Saved" value={formatG(saved)} accent="sky" />
      <Pill label="Calls" value={String(calls)} accent="gray" />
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
  accent: 'emerald' | 'sky' | 'gray'
}) => {
  const accents = {
    emerald: 'text-emerald-600',
    sky: 'text-sky-600',
    gray: 'text-gray-700',
  }
  return (
    <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 text-center">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
        {label}
      </p>
      <p
        className={`text-lg font-bold tabular-nums mt-1 ${accents[accent]}`}
      >
        {value}
      </p>
    </div>
  )
}

export default StatStrip
