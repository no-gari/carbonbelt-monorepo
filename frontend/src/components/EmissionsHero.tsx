'use client'

import { useMemo } from 'react'

import { useStats } from '@/hooks/useStats'

const formatGrams = (g: number): string => {
  if (g >= 1000) return `${(g / 1000).toFixed(2)} kg`
  if (g >= 10) return `${g.toFixed(1)} g`
  if (g >= 1) return `${g.toFixed(2)} g`
  if (g === 0) return '0 g'
  return `${(g * 1000).toFixed(0)} mg`
}

/**
 * Hero card — today's footprint, with an inline 7-day spark on the
 * right and "saved vs cloud" inline below. Dark gradient so it stands
 * out against the gray-50 dashboard background.
 */
const EmissionsHero = () => {
  const { stats } = useStats(30)

  const { todayTotal, todaySaved, last7 } = useMemo(() => {
    if (!stats) return { todayTotal: 0, todaySaved: 0, last7: [] as number[] }
    const todayKey = new Date().toISOString().slice(0, 10)
    const today = stats.daily.find((d) => d.date === todayKey)

    const last7Days: number[] = []
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(d.getDate() - i)
      const key = d.toISOString().slice(0, 10)
      const found = stats.daily.find((x) => x.date === key)
      last7Days.push((found?.cloudG ?? 0) + (found?.localG ?? 0))
    }

    return {
      todayTotal: (today?.cloudG ?? 0) + (today?.localG ?? 0),
      todaySaved: today?.savedG ?? 0,
      last7: last7Days,
    }
  }, [stats])

  return (
    <section className="relative overflow-hidden rounded-3xl p-6 shadow-lg bg-gradient-to-br from-gray-900 via-gray-800 to-emerald-900 text-white">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/90">
            Today
          </p>
          <p className="text-4xl font-extrabold tracking-tight mt-1.5">
            {formatGrams(todayTotal)}
          </p>
          <p className="text-[11px] text-gray-300 mt-0.5">
            CO₂eq emitted from your AI today
          </p>

          <div className="mt-4 inline-flex items-center gap-1.5 bg-emerald-500/20 text-emerald-200 px-2.5 py-1 rounded-full text-[11px] font-medium">
            <ArrowDown />
            {todaySaved > 0
              ? `${formatGrams(todaySaved)} saved vs cloud`
              : 'No local LLM use yet today'}
          </div>
        </div>

        <Spark values={last7} />
      </div>
    </section>
  )
}

const ArrowDown = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-3 h-3"
  >
    <path d="M8 3v10" />
    <path d="M4 9l4 4 4-4" />
  </svg>
)

const Spark = ({ values }: { values: number[] }) => {
  const max = Math.max(0.001, ...values)
  const w = 80
  const h = 56
  const step = w / Math.max(values.length - 1, 1)

  if (values.length === 0)
    return <div className="w-[80px] h-[56px] opacity-40" />

  const points = values
    .map((v, i) => {
      const x = i * step
      const y = h - (v / max) * h
      return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    .join(' ')

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="shrink-0 opacity-90"
      aria-hidden
    >
      <polyline
        points={points}
        fill="none"
        stroke="rgb(110 231 183)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {values.map((v, i) => {
        const x = i * step
        const y = h - (v / max) * h
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i === values.length - 1 ? 2.5 : 0}
            fill="rgb(167 243 208)"
          />
        )
      })}
    </svg>
  )
}

export default EmissionsHero
