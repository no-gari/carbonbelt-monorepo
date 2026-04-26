'use client'

import { useMemo } from 'react'

import type { DailyPoint } from '@/hooks/useStats'
import { useStats } from '@/hooks/useStats'

const DAYS = 30
const HEIGHT = 96

/**
 * 30-day stacked bar chart of daily emissions.
 * Cloud (gray) stacked on top of local (emerald). Pure inline SVG.
 */
const TrendChart = () => {
  const { stats } = useStats(DAYS)

  const series = useMemo(() => {
    const map = new Map<string, DailyPoint>()
    for (const d of stats?.daily ?? []) map.set(d.date, d)

    const out: DailyPoint[] = []
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    for (let i = DAYS - 1; i >= 0; i--) {
      const d = new Date(today)
      d.setDate(d.getDate() - i)
      const key = d.toISOString().slice(0, 10)
      out.push(
        map.get(key) ?? {
          date: key,
          cloudG: 0,
          localG: 0,
          savedG: 0,
          points: 0,
          cloudCount: 0,
          localCount: 0,
        },
      )
    }
    return out
  }, [stats])

  const max = useMemo(
    () => Math.max(0.001, ...series.map((s) => s.cloudG + s.localG)),
    [series],
  )

  return (
    <section className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          Last {DAYS} days
        </h2>
        <Legend />
      </div>

      <svg
        viewBox={`0 0 ${series.length * 10} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height: `${HEIGHT}px` }}
      >
        {series.map((d, i) => {
          const x = i * 10 + 1
          const barW = 8
          const total = d.cloudG + d.localG
          const totalH = (total / max) * HEIGHT
          const localH = (d.localG / max) * HEIGHT
          const cloudH = totalH - localH
          const cloudY = HEIGHT - totalH
          const localY = HEIGHT - localH
          return (
            <g key={d.date}>
              {cloudH > 0 && (
                <rect
                  x={x}
                  y={cloudY}
                  width={barW}
                  height={cloudH}
                  fill="#9ca3af"
                  rx={1.5}
                />
              )}
              {localH > 0 && (
                <rect
                  x={x}
                  y={localY}
                  width={barW}
                  height={localH}
                  fill="#10b981"
                  rx={1.5}
                />
              )}
              {totalH === 0 && (
                <rect
                  x={x}
                  y={HEIGHT - 1}
                  width={barW}
                  height={1}
                  fill="#e5e7eb"
                  rx={0.5}
                />
              )}
            </g>
          )
        })}
      </svg>
    </section>
  )
}

const Legend = () => (
  <div className="flex items-center gap-3 text-[10px] text-gray-500">
    <span className="flex items-center gap-1.5">
      <span className="w-2 h-2 rounded-sm bg-gray-400" /> Cloud
    </span>
    <span className="flex items-center gap-1.5">
      <span className="w-2 h-2 rounded-sm bg-emerald-500" /> Local
    </span>
  </div>
)

export default TrendChart
